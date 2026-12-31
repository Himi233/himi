# Security policy

## Supported versions

Himi is pre-1.0. Security fixes are made on the `main` branch only.

## Reporting a vulnerability

**Do not open a public issue for a security vulnerability.**

Use GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Select **Report a vulnerability**.
3. Provide a description, affected version or commit, reproduction steps or a proof of concept, impact, and any suggested mitigation.

This opens a private advisory visible only to the reporter and maintainers. If the button is unavailable, contact the maintainer [@Himi233](https://github.com/Himi233) through GitHub without including exploit details in a public message.

Please avoid including production secrets, real user data or full request/response bodies in a report. Use redacted examples where possible. We will acknowledge reports as soon as practical, agree on a disclosure timeline, and credit reporters who wish to be named.

## Out of scope

- Findings that require access to an already compromised account or physical device.
- Automated scanner output without a concrete affected path and realistic impact.
- Issues in third-party dependencies that are already fixed in a supported release; report those upstream where appropriate.

## Security model

This repository contains the SSR frontend only. It binds to `127.0.0.1` in production, expects a TLS-terminating reverse proxy, and acts as a BFF for the separate `himi-api` backend. Cookies and credentials are forwarded explicitly by adapters and must never be logged. Responsible disclosure for the API or service configuration should go to the owner of the affected component.
