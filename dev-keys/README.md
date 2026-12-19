Local development RSA keys are intentionally not committed. Generate a key pair before starting the auth service:

```sh
openssl genrsa -out dev-keys/jwt_private.pem 2048
openssl rsa -in dev-keys/jwt_private.pem -pubout -out dev-keys/jwt_public.pem
chmod 600 dev-keys/jwt_private.pem
```

These keys are for local development only. Use managed Kubernetes Secrets or an external secret manager in deployed environments.
