# HRMS print bridge

Prints KOTs and bills from the Billing screen straight to your network
thermal printers: instantly, without a print dialog, and **even when the
internet is down**.

Browsers can't talk to a printer directly, and the app's server (in the
cloud) can't reach printers inside your restaurant. The bridge is a tiny
program that runs on each billing counter's computer and passes print jobs
from the browser to the printers on your local network.

## Setup (once per counter computer)

1. Install [Node.js](https://nodejs.org) 18 or later.
2. Copy `print-bridge.mjs` to the computer.
3. Run it, giving the address you open the app at:

   ```bash
   node print-bridge.mjs --origin https://your-app.example.com
   ```

   It prints `HRMS print bridge … on http://127.0.0.1:9123`. Keep it running.
   To start it automatically at login, add the same command to Windows Task
   Scheduler / macOS Login Items / a systemd user service.

4. In the app, open **POS → Billing → Printing**, keep the bridge address
   `http://127.0.0.1:9123`, and click **Test bridge**.

Printers are configured in **Integrations → Printers** (IP address, port
9100). Give each printer a fixed IP in your router so it doesn't change.

## Safety

- Listens on `127.0.0.1` only, so other machines can't use it.
- Only the app address(es) given with `--origin` may send jobs; other websites
  are refused.
- Only sends to private network addresses (192.168.x.x, 10.x.x.x,
  172.16–31.x.x), never to the internet.

## Options

| Flag       | Env var                | Default                 |
| ---------- | ---------------------- | ----------------------- |
| `--port`   | `PRINT_BRIDGE_PORT`    | `9123`                  |
| `--origin` | `PRINT_BRIDGE_ORIGINS` | `http://localhost:3000` |

Several origins: `--origin https://a.example.com --origin https://b.example.com`.
