# SplitEase

An expense-splitting app for groups, built to demonstrate a complete DevOps delivery pipeline with **Docker, Git, GitLab CI/CD, and Kubernetes**.

Every merge to `main` is tested, security-scanned, built into container images, and deployed to Kubernetes with no manual step.

> **Implementation status:** this repository now contains the monorepo, responsive frontend shell, Auth API registration/login/token verification, service health/readiness endpoints, database bootstrap, and deployment scaffolding. Group, expense, balance, and settlement workflows are planned API surface, not implemented yet.

## Features

- Sign-up and login with JWT authentication
- Groups and members
- Expenses split equally or by custom amounts
- Balances per member and a simplified "who pays whom" plan

## Architecture

```mermaid
flowchart TD
    dev[Git push] --> test[Test: lint, Jest]
    test --> scan[Scan: Gitleaks, Semgrep]
    scan --> build[Build: Docker, Trivy gate]
    build --> registry[(GitLab registry)]
    registry --> deploy[Deploy job via GitLab agent]

    subgraph cluster[Kubernetes cluster - k3d]
        ingress[Traefik ingress]
        fe[Frontend: React, Nginx]
        auth[Auth API]
        exp[Expense API]
        db[(PostgreSQL)]
        ingress --> fe
        ingress --> auth
        ingress --> exp
        auth --> db
        exp --> db
    end

    deploy --> cluster
    user[User] --> ingress
```

| Component | Description | Port |
|---|---|---|
| Frontend | React single-page app served by Nginx | 8080 |
| Auth API | Registration, login, JWT issuing (RS256) | 4001 |
| Expense API | Groups, expenses, balances, settlements | 4002 |
| PostgreSQL | Two databases: `auth` and `expenses` | 5432 |

## Tech stack

| Area | Tools |
|---|---|
| Application | React, TypeScript, Node.js, Express, PostgreSQL |
| Testing | Node.js test runner, Supertest |
| Containers | Docker, Docker Compose |
| CI/CD | GitHub Actions, Docker Hub, optional GitLab CI/CD and GitLab agent for Kubernetes |
| Orchestration | Kubernetes (k3d), Kustomize, Traefik |
| Security | Gitleaks, Semgrep, Trivy |

## Repository structure

```
splitease/
├── apps/
│   ├── frontend/
│   ├── auth-service/
│   └── expense-service/
├── db/init/                 # SQL run on first database start
├── k8s/                     # Kubernetes manifests
├── .gitlab/agents/          # GitLab agent configuration
├── .gitlab-ci.yml           # Pipeline definition
└── docker-compose.yml       # Local development
```

## Getting started

### Prerequisites

- Git
- Docker Desktop
- Node.js (current LTS)
- kubectl
- k3d

### Run locally with Docker Compose

```bash
git clone https://gitlab.com/<your-username>/splitease.git
cd splitease
cp .env.example .env
openssl genrsa -out dev-keys/jwt_private.pem 2048
openssl rsa -in dev-keys/jwt_private.pem -pubout -out dev-keys/jwt_public.pem
chmod 600 dev-keys/jwt_private.pem
docker compose up --build
```

Open http://localhost:8080.

### Run the tests

```bash
npm ci
npm run lint
npm test
npm run build
```

### Publish images to Docker Hub

The GitHub Actions workflow at `.github/workflows/docker-publish.yml` publishes these images under the Docker ID `siddartha6174`:

- `siddartha6174/splitease-frontend`
- `siddartha6174/splitease-auth-service`
- `siddartha6174/splitease-expense-service`

Create those repositories in Docker Hub and set them to **Public**. Then create a Docker Hub access token with read and write permissions. In this GitHub repository, add it under **Settings → Secrets and variables → Actions** as `DOCKERHUB_TOKEN`. The workflow uses the Docker ID in the workflow file, so no username secret is needed. A push to `main` builds and scans the images, then publishes both the short commit-SHA tag and `latest`.

### Deploy to a local Kubernetes cluster

1. Create the cluster:

   ```bash
   k3d cluster create splitease -p "8080:80@loadbalancer"
   ```

2. Connect it to GitLab: go to **Operate → Kubernetes clusters → Connect a cluster**, select `splitease-agent`, and run the Helm command shown.

3. Generate an RSA key pair as described above, then create the namespace and application secrets. The manifests use public Docker Hub images, so no registry pull secret is needed:

   ```bash
   kubectl create namespace splitease
    kubectl -n splitease create secret generic postgres-env \
       --from-literal=POSTGRES_USER=splitease \
       --from-literal=POSTGRES_PASSWORD='<strong-password>'
    kubectl -n splitease create secret generic auth-service-env \
       --from-literal=DATABASE_URL='postgres://splitease:<strong-password>@postgres:5432/auth'
    kubectl -n splitease create secret generic expense-service-env \
       --from-literal=DATABASE_URL='postgres://splitease:<strong-password>@postgres:5432/expenses'
    kubectl -n splitease create secret generic auth-jwt-keys \
       --from-file=private.pem=dev-keys/jwt_private.pem \
       --from-file=public.pem=dev-keys/jwt_public.pem
   ```

4. Configure the GitLab agent context as the protected `KUBE_CONTEXT` CI/CD variable. If using the GitLab pipeline in a GitLab mirror, also add `DOCKERHUB_TOKEN` under GitLab CI/CD variables. Ensure all three Docker Hub repositories are public.

5. Merge a change to `main`. The pipeline builds, scans, publishes, and deploys the images. For a manual deployment after publishing, run `kubectl apply -k k8s/`.

To deploy by hand instead:

```bash
kubectl apply -k k8s/
```

## CI/CD pipeline

| Stage | Job | What it does |
|---|---|---|
| test | `node-checks` | Installs workspaces, type-checks, runs API smoke tests, and builds |
| scan | `secret-scan` | Gitleaks checks Git history for leaked secrets |
| scan | `code-scan` | Semgrep checks for insecure code patterns |
| build | `build-images` | Builds and publishes Docker Hub images; fails on HIGH or CRITICAL vulnerabilities (Trivy) |
| deploy | `deploy` | On `main` only: applies the manifests and waits for a healthy rollout |

Images are tagged with both `latest` and the short commit SHA, so every running version can trace back to exact code.

## API surface

The starter currently implements registration, login, and token verification in the Auth API. The group and expense routes below describe the planned Expense API surface and are not implemented yet.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Return a JWT |
| GET | `/api/auth/me` | Current user |
| POST | `/api/groups` | Create a group (planned) |
| POST | `/api/groups/:id/members` | Add a member (planned) |
| POST | `/api/groups/:id/expenses` | Add an expense with its splits (planned) |
| GET | `/api/groups/:id/balances` | Net balance per member (planned) |
| GET | `/api/groups/:id/settle-plan` | Simplified list of payments (planned) |
| POST | `/api/groups/:id/settlements` | Record a payment (planned) |

Each service also exposes `/healthz` and `/readyz`.

## Security

- No secrets in Git: Gitleaks in the pipeline, Kubernetes Secrets at runtime
- Multi-stage application images running as a non-root user
- Image vulnerability gate with Trivy
- Network policies: all traffic denied by default, only required paths allowed
- Read-only root filesystems and resource limits on application pods
- Asymmetric JWT signing: only the Auth API holds the private key
- Deployments only from the protected `main` branch

## Results

| Metric | Value |
|---|---|
| Pipeline duration, push to live | _TODO_ |
| Image size, auth service | _TODO_ |
| HIGH/CRITICAL vulnerabilities | _TODO_ |
| Test coverage | _TODO_ |

## Roadmap

- [ ] Prometheus and Grafana monitoring
- [ ] Deploy to AWS with Terraform
- [ ] GitOps with Argo CD

## Author

Siddartha Nanuvala · [LinkedIn](http://www.linkedin.com/in/siddartha-nanuvala)
