package auth

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"

	"ArendaHub/internal/domain"
	"ArendaHub/internal/domain/user"
)

func init() { bcryptCost = bcrypt.MinCost }

// fakeStore is an in-memory UserStore.
type fakeStore struct {
	users map[string]user.User // by email
}

func newFakeStore() *fakeStore { return &fakeStore{users: map[string]user.User{}} }

func (f *fakeStore) Create(_ context.Context, n user.NewUser) (user.User, error) {
	if _, ok := f.users[n.Email]; ok {
		return user.User{}, domain.ErrConflict
	}
	u := user.User{ID: uuid.New(), Email: n.Email, PasswordHash: n.PasswordHash, FullName: n.FullName, Phone: n.Phone}
	f.users[n.Email] = u
	return u, nil
}

func (f *fakeStore) GetByEmail(_ context.Context, email string) (user.User, error) {
	if u, ok := f.users[email]; ok {
		return u, nil
	}
	return user.User{}, domain.ErrNotFound
}

func newService() *Service {
	return NewService(newFakeStore(), "0123456789abcdef0123456789abcdef", time.Hour)
}

func validInput() RegisterInput {
	return RegisterInput{Email: "Abzal@Example.com", Password: "s3cret-pass", FullName: "Abzal S", Phone: "+77001112233"}
}

func TestRegisterThenLogin(t *testing.T) {
	svc, ctx := newService(), context.Background()

	res, err := svc.Register(ctx, validInput())
	if err != nil {
		t.Fatalf("register: %v", err)
	}
	if res.User.Email != "abzal@example.com" {
		t.Errorf("email not normalized: %q", res.User.Email)
	}
	if res.User.PasswordHash == "s3cret-pass" {
		t.Error("password stored in plain text")
	}

	login, err := svc.Login(ctx, LoginInput{Email: "ABZAL@example.com", Password: "s3cret-pass"})
	if err != nil {
		t.Fatalf("login: %v", err)
	}
	id, err := svc.ParseToken(login.Token)
	if err != nil || id != res.User.ID {
		t.Errorf("token round trip: id=%v err=%v", id, err)
	}
}

func TestRegisterDuplicateEmail(t *testing.T) {
	svc, ctx := newService(), context.Background()
	if _, err := svc.Register(ctx, validInput()); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Register(ctx, validInput()); !errors.Is(err, domain.ErrConflict) {
		t.Errorf("want ErrConflict, got %v", err)
	}
}

func TestRegisterValidation(t *testing.T) {
	tests := map[string]func(*RegisterInput){
		"email":     func(in *RegisterInput) { in.Email = "not-an-email" },
		"password":  func(in *RegisterInput) { in.Password = "short" },
		"full_name": func(in *RegisterInput) { in.FullName = "   " },
	}
	for field, mutate := range tests {
		t.Run(field, func(t *testing.T) {
			in := validInput()
			mutate(&in)
			_, err := newService().Register(context.Background(), in)
			var ve *domain.ValidationError
			if !errors.As(err, &ve) {
				t.Fatalf("want ValidationError, got %v", err)
			}
			if _, ok := ve.Fields[field]; !ok {
				t.Errorf("no error reported for %q: %v", field, ve.Fields)
			}
		})
	}
}

func TestLoginFailures(t *testing.T) {
	svc, ctx := newService(), context.Background()
	if _, err := svc.Register(ctx, validInput()); err != nil {
		t.Fatal(err)
	}
	for name, in := range map[string]LoginInput{
		"wrong password": {Email: "abzal@example.com", Password: "wrong-password"},
		"unknown email":  {Email: "nobody@example.com", Password: "s3cret-pass"},
	} {
		if _, err := svc.Login(ctx, in); !errors.Is(err, domain.ErrUnauthorized) {
			t.Errorf("%s: want ErrUnauthorized, got %v", name, err)
		}
	}
}

func TestParseTokenRejectsBadTokens(t *testing.T) {
	svc := newService()
	other := NewService(newFakeStore(), "ffffffffffffffffffffffffffffffff", time.Hour)
	expired := NewService(newFakeStore(), "0123456789abcdef0123456789abcdef", -time.Hour)

	foreign, _ := other.issueToken(uuid.New())
	old, _ := expired.issueToken(uuid.New())

	for name, tok := range map[string]string{"garbage": "abc.def.ghi", "wrong secret": foreign, "expired": old} {
		if _, err := svc.ParseToken(tok); !errors.Is(err, domain.ErrUnauthorized) {
			t.Errorf("%s: want ErrUnauthorized, got %v", name, err)
		}
	}
}
