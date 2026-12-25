// Command share serves only the compiled site and the public application API.
package main

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

const apiURL = "http://127.0.0.1:8087"

func routes(dist fs.FS, backend http.Handler) http.Handler {
	files := http.FileServerFS(dist)
	mux := http.NewServeMux()
	mux.Handle("/api/v1/admin/", http.NotFoundHandler())
	mux.Handle("/api/v1/", backend)
	mux.Handle("GET /healthz", backend)
	mux.Handle("/api/", http.NotFoundHandler())
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" && r.Method != "HEAD" {
			w.WriteHeader(405)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name != "" {
			info, err := fs.Stat(dist, name)
			if !fs.ValidPath(name) || strings.HasPrefix(name, ".") || err != nil || !info.Mode().IsRegular() {
				http.NotFound(w, r)
				return
			}
		}
		files.ServeHTTP(w, r)
	})
	return mux
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	dist, err := os.OpenRoot("../frontend/dist")
	if err != nil {
		return err
	}
	defer dist.Close()
	if _, err := dist.Stat("index.html"); err != nil {
		return err
	}
	target, _ := url.Parse(apiURL)
	proxy := &httputil.ReverseProxy{Rewrite: func(p *httputil.ProxyRequest) {
		p.SetURL(target)
		p.Out.Host = p.In.Host
	}}
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer listener.Close()
	server := &http.Server{Handler: routes(dist.FS(), proxy), ReadHeaderTimeout: 8 * time.Second, IdleTimeout: 60 * time.Second}
	defer server.Close()
	go func() {
		if err := server.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Print(err)
			stop()
		}
	}()
	base := "http://" + listener.Addr().String()
	client := http.Client{Timeout: 5 * time.Second}
	for _, path := range []string{"/", "/healthz", "/api/v1/listings?limit=1"} {
		resp, err := client.Get(base + path)
		if err != nil {
			return err
		}
		resp.Body.Close()
		if resp.StatusCode != 200 {
			return fmt.Errorf("%s: %s (start backend first)", path, resp.Status)
		}
	}
	fmt.Println("ArendaHub ready. Share the https://…trycloudflare.com URL below. Ctrl+C stops sharing.")
	cmd := exec.CommandContext(ctx, "cloudflared", "tunnel", "--url", base)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	err = cmd.Run()
	if ctx.Err() != nil {
		return nil
	}
	return err
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
