// Package httpx contains JSON and error helpers shared by all HTTP handlers and middleware.
package httpx

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"ArendaHub/internal/domain"
)

type ErrorBody struct {
	Error ErrorDetail `json:"error"`
}

type ErrorDetail struct {
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Fields  map[string]string `json:"fields,omitempty"`
}

func WriteJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("encode response", "err", err)
	}
}

// DecodeJSON reads a size-limited JSON body and rejects unknown fields.
func DecodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil || dec.Decode(new(any)) != io.EOF {
		return &domain.ValidationError{Fields: map[string]string{
			"body": "must be valid JSON containing only known fields",
		}}
	}
	return nil
}

// WriteError is the single place where errors become HTTP responses.
func WriteError(w http.ResponseWriter, r *http.Request, err error) {
	var ve *domain.ValidationError
	switch {
	case errors.As(err, &ve):
		WriteJSON(w, http.StatusUnprocessableEntity, ErrorBody{ErrorDetail{
			Code: "validation_failed", Message: "request validation failed", Fields: ve.Fields,
		}})
	case errors.Is(err, domain.ErrNotFound):
		WriteJSON(w, http.StatusNotFound, ErrorBody{ErrorDetail{Code: "not_found", Message: "resource not found"}})
	case errors.Is(err, domain.ErrConflict):
		WriteJSON(w, http.StatusConflict, ErrorBody{ErrorDetail{Code: "conflict", Message: "resource already exists"}})
	case errors.Is(err, domain.ErrUnauthorized):
		w.Header().Set("WWW-Authenticate", "Bearer")
		WriteJSON(w, http.StatusUnauthorized, ErrorBody{ErrorDetail{Code: "unauthorized", Message: "invalid credentials or token"}})
	case errors.Is(err, domain.ErrForbidden):
		WriteJSON(w, http.StatusForbidden, ErrorBody{ErrorDetail{Code: "forbidden", Message: "access denied"}})
	default:
		slog.ErrorContext(r.Context(), "internal error", "method", r.Method, "path", r.URL.Path, "err", err)
		WriteJSON(w, http.StatusInternalServerError, ErrorBody{ErrorDetail{Code: "internal_error", Message: "internal server error"}})
	}
}
