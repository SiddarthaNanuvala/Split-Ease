# SplitEase

An expense-splitting app for groups, built to demonstrate a complete DevOps delivery pipeline with **Docker, Git, GitLab CI/CD, and Kubernetes**.

Every merge to `main` is tested, security-scanned, built into container images, and deployed to Kubernetes with no manual step.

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
| Testing | Jest, Supertest |
| Containers | Docker, Docker Compose |
| CI/CD | GitLab CI/CD, GitLab Container Registry, GitLab agent for Kubernetes |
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
cp apps/auth-service/.env.example apps/auth-service/.env.local
cp apps/expense-service/.env.example apps/expense-service/.env.local
docker compose up --build
```

Open http://localhost:8080.

### Run the tests

```bash
cd apps/expense-service
npm ci
npm test
```

### Deploy to a local Kubernetes cluster

1. Create the cluster:

   ```bash
   k3d cluster create splitease -p "8080:80@loadbalancer"
   ```

2. Connect it to GitLab: go to **Operate → Kubernetes clusters → Connect a cluster**, select `splitease-agent`, and run the Helm command shown.

3. Create the namespace and the registry secret, using a deploy token with `read_registry` scope:

   ```bash
   kubectl create namespace splitease
   kubectl -n splitease create secret docker-registry gitlab-registry \
     --docker-server=registry.gitlab.com \
     --docker-username=<token-name> \
     --docker-password=<token>
   ```

4. Create the application secrets:

   ```bash
   kubectl -n splitease create secret generic auth-service-env --from-env-file=apps/auth-service/.env.k8s
   kubectl -n splitease create secret generic expense-service-env --from-env-file=apps/expense-service/.env.k8s
   ```

5. Merge a change to `main`. The pipeline deploys the app to http://localhost:8080.

To deploy by hand instead:

```bash
kubectl apply -k k8s/
```

## CI/CD pipeline

| Stage | Job | What it does |
|---|---|---|
| test | `test` | Lints and runs unit and API tests for each app |
| scan | `secret-scan` | Gitleaks checks the Git history for leaked secrets |
| scan | `code-scan` | Semgrep checks for insecure code patterns |
| build | `build` | Builds each image and fails on HIGH or CRITICAL vulnerabilities (Trivy) |
| deploy | `deploy` | On `main` only: applies the manifests and waits for a healthy rollout |

Images are tagged with the commit ID, so every running version traces back to exact code.

## API

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Return a JWT |
| GET | `/api/auth/me` | Current user |
| POST | `/api/groups` | Create a group |
| POST | `/api/groups/:id/members` | Add a member |
| POST | `/api/groups/:id/expenses` | Add an expense with its splits |
| GET | `/api/groups/:id/balances` | Net balance per member |
| GET | `/api/groups/:id/settle-plan` | Simplified list of payments |
| POST | `/api/groups/:id/settlements` | Record a payment |

Each service also exposes `/healthz` and `/readyz`.

## Security

- No secrets in Git: Gitleaks in the pipeline, Kubernetes Secrets at runtime
- Multi-stage images running as a non-root user
- Image vulnerability gate with Trivy
- Network policies: all traffic denied by default, only required paths allowed
- Read-only root filesystem and resource limits on every pod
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
