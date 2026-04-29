# Heroku XHTTP Relay

Simple Heroku HTTP relay project for your own upstream service.

Use this project only with your own domain/server or with permission.

## Required Environment Variable

Set:

```txt
TARGET_DOMAIN=https://your-domain.com:443
```

The domain should include protocol and port.

Correct examples:

```txt
https://example.com:443
https://sub.example.com:443
https://api.example.com:8443
```

## Deploy With Heroku CLI

```bash
cd heroku-relay
heroku login
heroku create your-app-name
heroku config:set TARGET_DOMAIN="https://your-domain.com:443"
git init
git add .
git commit -m "Deploy Heroku relay"
git push heroku main
```

If your local branch is not named `main`, use:

```bash
git push heroku HEAD:main
```

## Usage

| What you open | What it forwards to |
|---|---|
| `https://your-app.herokuapp.com/` | `https://your-domain.com:443/` |
| `https://your-app.herokuapp.com/path` | `https://your-domain.com:443/path` |
| `https://your-app.herokuapp.com/api/test` | `https://your-domain.com:443/api/test` |

## Local Test

```bash
set TARGET_DOMAIN=https://example.com:443
npm start
```

PowerShell:

```powershell
$env:TARGET_DOMAIN="https://example.com:443"
npm start
```
