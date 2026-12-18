# Running the Yagnika website on an Oracle server (Mumbai)

The website (`apps/web`) moves from Vercel to a free Oracle Cloud server in Mumbai. The
database, logins, files and edge functions stay on **Supabase** (also Mumbai). Nothing in the
app code changes.

```
Visitor ──► Cloudflare (free: HTTPS, caching, attack protection)
              │
              ▼
        Oracle server, Mumbai (Always Free ARM, Ubuntu 24.04)
          Caddy :443  ──►  Next.js :3000 (systemd service "yagnika-web")
              │
              ▼
        Supabase, Mumbai (database, auth, storage, functions, scheduled jobs)
```

Do the parts in order. Parts A–F don't touch the live site; it switches only in part H, and
part I explains how to switch back.

| Part | What | Time |
|---|---|---|
| A | Protect your card | 15 min |
| B | Oracle account, spending guards | 30 min |
| C | Create the server | 20 min |
| D | Set up the server, first deploy | 45 min |
| E | Cloudflare and the test address | 45 min |
| F | Test everything on test.yagnika.co.in | 1 hour |
| G | Automatic deploys from GitHub | 20 min |
| H | Switch the live site | 15 min |
| I | Day to day, and switching back | — |

Files in this folder: `setup-server.sh` (one-time server setup), `deploy.sh` (build and switch
a release), `rollback.sh` (back to the previous release), `yagnika-web.service`, `Caddyfile`,
`env.example`. The GitHub workflow is `.github/workflows/deploy-oracle.yml`.

---

## A. Protect your card

Oracle has **no hard spending limit**: its budgets only send alerts. Use three layers instead,
so an unexpected bill is practically impossible:

1. **Card limit (your bank).** In your bank's app or net banking, open the card's controls
   (often *Cards → Manage card → Set limits*) and set the **online** limit, and the
   **international** limit if it's on, to a small amount such as ₹2,000. Sign-up needs online
   payments allowed, so don't switch them off. A separate card, or a virtual card from your
   bank with a low limit, is even safer.
2. **Quotas (Oracle, part B4).** Oracle stops anyone, including you, from creating more than
   the free resources. This blocks paid servers from being created at all.
3. **Budget alert (Oracle, part B5).** You get an email the moment anything costs money.

---

## B. Oracle account and spending guards

**B1. Sign up.** Go to <https://www.oracle.com/cloud/free/> → *Start for free*.
- **Home region: India West (Mumbai).** You can't change it later, and free servers exist only
  in the home region.
- Account type: *Individual* is fine (you can change billing details later).
- The card check places a small temporary hold that is released.

**B2. Turn on two-step login.** Profile (top right) → *My profile* → set up multi-factor
authentication with an authenticator app. This account controls the server that runs the site.

**B3. Upgrade to Pay As You Go.** *Billing & Cost Management → Upgrade and Manage Payment*
→ *Pay As You Go*. Free resources stay free; this only stops Oracle from reclaiming an idle free
server. Do B4 and B5 straight away.

**B4. Quotas: limit the account to the free resources.**
*Governance & Administration → Tenancy Management → Quota Policies → Create Quota Policy*,
compartment = the root (your tenancy name), name `free-only`, statements:

```
zero compute-core quotas in tenancy
set compute-core quota standard-a1-core-count to 4 in tenancy
zero compute-memory quotas in tenancy
set compute-memory quota standard-a1-memory-count to 24 in tenancy
set block-storage quota total-storage-gb to 200 in tenancy
zero load-balancer quotas in tenancy
```

This allows only the free ARM server (up to 4 cores / 24 GB), at most 200 GB of disk, and no
load balancers. If Oracle rejects a line (quota names change occasionally), it shows which one.
Fix or drop that line, and check the current names on Oracle's "Available Quotas by Service" page.

**B5. Budget alert.** *Billing & Cost Management → Budgets → Create Budget*: target = root
compartment, monthly amount ₹100, alert rule *Actual spend* at **1%** → your email. Add a
second rule at 100%.

---

## C. Create the server

**C1. Make an SSH key on your PC** (PowerShell):

```powershell
ssh-keygen -t ed25519 -f $HOME\.ssh\yagnika_oracle
```

Choose a passphrase you will remember. This creates `yagnika_oracle` (private: never share it)
and `yagnika_oracle.pub` (public: goes to Oracle).

**C2. Create the instance.** *Compute → Instances → Create instance*:
- Name: `yagnika-web`
- Image: **Canonical Ubuntu 24.04** (pick the build for **aarch64** / ARM)
- Shape: *Change shape* → **Ampere** → **VM.Standard.A1.Flex**, **2 OCPUs, 12 GB memory**
  (half the free allowance; leaves room for a practice server)
- Networking: *Create new virtual cloud network*, *public subnet*, **Assign a public IPv4
  address: yes**
- SSH keys: *Upload public key* → `yagnika_oracle.pub`
- Boot volume: default size (about 47 GB) is plenty

If it says **"Out of capacity"**, free ARM servers in Mumbai are temporarily used up. Try again
later or the next day; it usually works within a day or two.

**C3. Open the web ports in Oracle's network.** Instance page → the subnet link →
*Security Lists* → *Default Security List* → *Add Ingress Rules*, twice:
- Source CIDR `0.0.0.0/0`, TCP, destination port **80**
- Source CIDR `0.0.0.0/0`, TCP, destination port **443**

(Port 22 for SSH is already open.)

**C4. Connect.** Note the instance's **Public IP address**, then in PowerShell:

```powershell
ssh -i $HOME\.ssh\yagnika_oracle ubuntu@<PUBLIC_IP>
```

Type `yes` the first time. You're now on the server. Type `exit` to leave.

---

## D. Set up the server and do the first deploy

**D1. Copy the setup files to the server** (PowerShell on your PC, from `D:\yagnika`):

```powershell
scp -i $HOME\.ssh\yagnika_oracle -r deploy\oracle ubuntu@<PUBLIC_IP>:~/
```

**D2. Run the setup** (on the server, as `ubuntu`):

```bash
bash ~/oracle/setup-server.sh
```

This installs updates (and turns on automatic security updates), Node.js 24 and Caddy. It opens
ports 80/443 in the server's own firewall, creates the `yagnika` app user and `/srv/yagnika`,
and installs the website service. It takes about 5–10 minutes.

**D3. Connect the server to GitHub (read-only).** On the server:

```bash
sudo -iu yagnika                                   # become the app user
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub                       # copy this line
```

GitHub → the `yagnika` repository → *Settings → Deploy keys → Add deploy key*: title
`oracle-server`, paste the line, **leave "Allow write access" unticked**. Then, still as
`yagnika` on the server:

```bash
printf 'Host github.com\n  IdentityFile ~/.ssh/github_deploy\n' >> ~/.ssh/config
git clone git@github.com:Rahuljallapali/yagnika.git /srv/yagnika/repo   # type "yes" once
```

**D4. Secrets.** Still as `yagnika`:

```bash
nano /srv/yagnika/shared/.env.production.local
```

Fill it like `env.example`, copying each value from **Vercel → project → Settings →
Environment Variables (Production)**. Paste the Firebase service-account JSON as **one line**
inside single quotes. Save with Ctrl+O, Enter, Ctrl+X. Only the `yagnika` user can read this
file. Don't paste these values anywhere else.

**D5. First deploy.**

```bash
bash /srv/yagnika/repo/deploy/oracle/deploy.sh
```

It downloads packages and builds (about 3–6 minutes), starts the site and checks it answers.
You should see `==> Live: <commit>`. Check it yourself:

```bash
curl -sI http://127.0.0.1:3000/ | head -1          # HTTP/1.1 200 OK
exit                                               # back to ubuntu
```

If something fails, see *Logs* in part I.

---

## E. Cloudflare and the test address

Cloudflare (free plan) handles HTTPS for visitors, caches images and scripts, and blocks attack
traffic. It needs to manage the domain's DNS.

**E1. Add the domain.** <https://dash.cloudflare.com> → sign up → *Add a domain* →
`yagnika.co.in` → **Free** plan. Cloudflare imports the existing DNS records.

**E2. Check the imported records carefully before changing anything.** Compare them with
your current DNS provider (if the domain uses Vercel's nameservers, the records are in
*Vercel → Domains → yagnika.co.in*; otherwise at your registrar). Every record must be in
Cloudflare: website (A/CNAME for `@` and `www`), **email (MX, and TXT for SPF/DKIM/DMARC)**, and
verification TXT records (Google, Meta/WhatsApp, Brevo, Play Console…). A missing MX record
means lost email.

For now leave `@` and `www` exactly as they are, pointing at Vercel. Set those two to **DNS only**
(grey cloud), so the live site keeps working unchanged.

**E3. Switch nameservers.** Cloudflare shows two nameservers. At your **domain registrar**
(where yagnika.co.in was bought), replace the nameservers with Cloudflare's. It takes from
minutes up to 24 hours; Cloudflare emails you when it's active. The site stays on Vercel
throughout.

**E4. Origin certificate** (encrypts Cloudflare ↔ your server). Cloudflare → *SSL/TLS →
Origin Server → Create Certificate* → hostnames `yagnika.co.in, *.yagnika.co.in`, validity 15
years → Create. Keep the page open, then on the server (as `ubuntu`):

```bash
sudo nano /etc/caddy/certs/origin.pem        # paste the "Origin Certificate", save
sudo nano /etc/caddy/certs/origin-key.pem    # paste the "Private Key", save
sudo chown root:caddy /etc/caddy/certs/*.pem && sudo chmod 640 /etc/caddy/certs/*.pem
sudo systemctl reload caddy && systemctl status caddy --no-pager | head -5
```

The private key is shown only once. If you lose it, create a new certificate.

**E5. SSL mode.** Cloudflare → *SSL/TLS → Overview* → **Full (strict)**.

**E6. Test address.** Cloudflare → *DNS → Add record*: type **A**, name `test`, IPv4 = the
server's public IP, **Proxied** (orange cloud).

**E7. Allow logins on the test address.** Supabase dashboard → *Authentication → URL
Configuration → Redirect URLs* → add `https://test.yagnika.co.in/**`. Keep the existing ones.

Open <https://test.yagnika.co.in>. It's the same site, served from Oracle, using the live
database.

---

## F. Test on test.yagnika.co.in

It uses the **live** database, so use your own test accounts and cancel anything you book.

- [ ] Home, pooja pages, stotras, festivals and the panchang load quickly, with images
- [ ] Log in (email and Google) and log out
- [ ] Book a pooja (date, time, address, map) and see it in My bookings
- [ ] Pandit login: leads, accept a job, chat
- [ ] Admin: dashboard, bookings, users, Errors page
- [ ] Payment screen opens (Razorpay). A real payment isn't needed; cancel at the bank page
- [ ] Notifications still arrive. They're sent by the live site's scheduled calls, which still go
      to www (Vercel) until part H

If something differs from www, check the logs (part I) and tell me what you see.

---

## G. Automatic deploys from GitHub

After this, every push to `main` that changes the website builds and goes live on Oracle, like
Vercel today.

**G1. A key for GitHub to reach the server** (PowerShell on your PC; press Enter for no
passphrase, since GitHub can't type one):

```powershell
ssh-keygen -t ed25519 -f $HOME\.ssh\yagnika_actions
Get-Content $HOME\.ssh\yagnika_actions.pub
```

On the server, add that line for the app user:

```bash
sudo -iu yagnika
nano ~/.ssh/authorized_keys      # paste the line, save
chmod 600 ~/.ssh/authorized_keys
exit
```

**G2. Server fingerprint** (PowerShell): `ssh-keyscan -t ed25519 <PUBLIC_IP>` and copy the
output line.

**G3. GitHub secrets.** Repository → *Settings → Secrets and variables → Actions*:
- *Secrets* → `ORACLE_HOST` = the public IP
- *Secrets* → `ORACLE_SSH_KEY` = the whole content of `$HOME\.ssh\yagnika_actions` (the file
  **without** `.pub`: open it in Notepad, copy everything including the BEGIN/END lines)
- *Secrets* → `ORACLE_KNOWN_HOSTS` = the line from G2
- *Variables* → `ORACLE_DEPLOY` = `true`

**G4. Try it.** *Actions → Deploy website to Oracle → Run workflow*. It finishes green in a few
minutes. A deploy uses about 5 of GitHub's free monthly Actions minutes, so the free allowance
covers hundreds of deploys a month.

---

## H. Switch the live site

Do this at a quiet hour, after part F passed.

1. Cloudflare → *DNS*: change **`www`** to type **A** → the server's IP, **Proxied**. Change
   **`@`** (yagnika.co.in) the same way. Caddy redirects it to www.
2. Within a minute or two, <https://www.yagnika.co.in> is served by Oracle. Check part F's list
   again on www. The scheduled notification calls from Supabase now reach Oracle too.
3. Add a free uptime check: <https://uptimerobot.com> → HTTPS monitor for
   `https://www.yagnika.co.in` every 5 minutes, alert to your email (and phone app).
4. Keep the Vercel project for now as the fallback (part I). After two or three calm weeks,
   downgrade Vercel to the free plan. Don't delete the project.

---

## I. Day to day

**What happens automatically:** deploys on push (part G), restart if the site crashes or the
server reboots, security updates for Ubuntu, and HTTPS (Cloudflare origin certificate valid for 15
years).

**Logs** (on the server):

```bash
journalctl -u yagnika-web -n 100 --no-pager      # website output and errors
journalctl -u yagnika-web -f                     # live (Ctrl+C to stop)
systemctl status yagnika-web caddy --no-pager    # are both running?
```

App errors also appear in **Admin → Errors**, as before.

**Deploy by hand / go back a version** (as `yagnika`: `sudo -iu yagnika`):

```bash
bash /srv/yagnika/repo/deploy/oracle/deploy.sh             # latest main
bash /srv/yagnika/repo/deploy/oracle/rollback.sh           # previous release, in seconds
```

`deploy.sh` also goes back by itself if a new release doesn't answer.

**Changing a secret:** edit `/srv/yagnika/shared/.env.production.local` as `yagnika`, then run
`deploy.sh`. A secret that starts with `NEXT_PUBLIC_` is baked in at build time, so a restart
alone isn't enough.

**Reboot after big updates** (once a month is fine): `sudo reboot`. The site comes back by itself in about
a minute.

**Switching back to Vercel** (if the server has trouble you can't fix quickly): Cloudflare →
*DNS* → set `www` to CNAME `cname.vercel-dns.com` and `@` to A `76.76.21.21`, both **DNS
only** (grey cloud). Use the values Vercel shows under *Domains* if they differ. Vercel takes
over within minutes.

**Costs:** check *Billing → Cost Analysis* once a month; it should read ₹0. The budget email
(B5) warns you if anything starts costing money.
