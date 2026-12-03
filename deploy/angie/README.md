# Angie reverse proxy

Target: Debian 13, `wwn@HOST` (`ssh swe-1`). Angie serves
`wwnsolution.com` over HTTPS and proxies to Docker on `127.0.0.1:3000`.
`wwncv.tech` retains its own certificate and redirects to the new domain.

## DNS

Keep the domain's existing Timeweb nameservers. For each web domain keep one apex A record pointing to this server:

| Type | Host | Value | TTL |
| --- | --- | --- | --- |
| A | @ | IP | 600 |

MX and SPF records are only used for email; keep them if using Timeweb mail.
The mail host, MX, SPF, DKIM and DMARC records stay in the existing mail setup.

## Installation

Install Angie from its [official Debian repository](https://en.angie.software/angie/docs/installation/oss_packages/).
The server uses `/usr/share/keyrings/angie-signing.gpg` and:

```text
deb [signed-by=/usr/share/keyrings/angie-signing.gpg] https://download.angie.software/angie/debian/13 trixie main
```

Back up `/etc/angie` before applying these files. Disable the package's
`http.d/default.conf` (rename to `default.conf.disabled`). Copy `angie.conf` to
`/etc/angie/angie.conf` and both files from `http.d/` into `/etc/angie/http.d/`.
During migration verify the new domain over HTTPS before enabling the old-domain redirect.

```sh
sudo angie -t
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo systemctl enable --now angie
# Subsequent config updates:
sudo angie -t && sudo systemctl reload angie
```

Port 53 and ACME NS delegation are not required. Stop any other listener on 80/443
before starting Angie. Caddy is disabled on this host and its config retained
for rollback. Application delivery via GitHub does not replace proxy configs.

## Certificates and checks

Angie's built-in [HTTP ACME client](https://en.angie.software/angie/docs/configuration/acme/#http-validation)
issues and renews the Let's Encrypt certificate automatically; no cron or
Certbot is required. Issuance requires the A record above to resolve publicly and TCP 80 to be reachable.
Angie handles the HTTP challenge automatically, including with the HTTPS redirect.
Failed requests retry after one hour; avoid repeated reloads during DNS setup.

```sh
dig A wwnsolution.com +short
sudo systemctl status angie
sudo tail -n 30 /var/log/angie/error.log
curl -I https://wwnsolution.com/ru
curl -I https://wwncv.tech/en
sudo openssl x509 -in /var/lib/angie/acme/wwncv/certificate.pem -noout -dates -issuer -ext subjectAltName
```

Back up `/var/lib/angie/acme/` securely to preserve the ACME account and keys.
Never commit that directory or private keys. General access logs are disabled.
Error logs may contain request details and should be handled as operational data.

## Daily unique visits

The canonical host records the date of the first successful HTML visit per
browser per UTC day and a flag for known bots based on the request User-Agent.
The same day marker is used by all browsers. The dedicated log stores neither
User-Agent nor IP and is rotated by the Angie package. A timer copies just the daily totals into
the site's existing Docker volume and retains up to 90 days.

Install the collector on the reverse proxy host after enabling the new virtual
host config. Set the start date to the first UTC day the visit log was active.

```sh
sudo install -D -m 0644 collect-visits.py /usr/local/lib/wwn/collect-visits.py
sudo install -m 0644 wwn-visit-counts.service wwn-visit-counts.timer /etc/systemd/system/
printf 'VISIT_COUNTS_SINCE=%s\n' 2026-12-03 | sudo tee /etc/wwn-visit-counts.conf
sudo systemctl daemon-reload
sudo systemctl start wwn-visit-counts.service
sudo systemctl enable --now wwn-visit-counts.timer
```
