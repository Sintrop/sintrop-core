import { GO_SINTROP_RELEASES_URL, releaseFileName } from './goSintrop'

export const EXAMPLE_DOMAIN = 'rpc.example.com'

/** Only host names: the domain goes inside shell commands and the nginx configuration. */
export const isDomain = (value: string): boolean =>
  /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value)

export const PACKAGES = `sudo apt update
sudo apt install -y curl unzip nginx certbot python3-certbot-nginx`

export const FIREWALL = `sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw allow 25225
sudo ufw enable`

export function installCommands(tag?: string): string {
  const file = releaseFileName('ubuntu', tag)
  const url = `${GO_SINTROP_RELEASES_URL}/download/${file}`
  return `curl -LO ${url}
curl -LO ${url}.sha256
sha256sum -c ${file}.sha256
unzip -o ${file}
sudo install -m 755 geth /usr/local/bin/geth`
}

/**
 * The RPC answers only on 127.0.0.1, behind nginx. With `--gcmode archive` the state is written to
 * the disk block by block, so a power failure does not send the node back to an old block.
 */
export const SERVICE = `sudo useradd --system --create-home --home-dir /var/lib/sintrop --shell /usr/sbin/nologin sintrop

sudo tee /etc/systemd/system/sintrop.service > /dev/null <<'EOF'
[Unit]
Description=Sintrop RPC node
After=network-online.target
Wants=network-online.target

[Service]
User=sintrop
ExecStart=/usr/local/bin/geth --sintrop --datadir /var/lib/sintrop/node --syncmode full --gcmode archive --cache 512 --port 25225 --http --http.addr 127.0.0.1 --http.port 8545 --http.api eth,net,web3 --http.corsdomain '*'
Restart=always
RestartSec=5
KillSignal=SIGINT
TimeoutStopSec=300

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now sintrop`

export const LOGS = 'sudo journalctl -u sintrop -f'
export const NODE_BLOCK = 'sudo geth attach --exec eth.blockNumber /var/lib/sintrop/node/geth.ipc'

export const nginxCommands = (domain: string): string =>
  `sudo tee /etc/nginx/sites-available/sintrop-rpc > /dev/null <<'EOF'
limit_req_zone $binary_remote_addr zone=sintrop_rpc:10m rate=20r/s;

server {
  listen 80;
  server_name ${domain};
  client_max_body_size 1m;

  location / {
    limit_req zone=sintrop_rpc burst=40 nodelay;
    proxy_pass http://127.0.0.1:8545;
    proxy_set_header Host localhost;
  }
}
EOF

sudo ln -sf /etc/nginx/sites-available/sintrop-rpc /etc/nginx/sites-enabled/sintrop-rpc
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d ${domain}`

export const testCommand = (domain: string): string =>
  `curl -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' https://${domain}`

export const updateCommands = (tag?: string): string =>
  `${installCommands(tag)}
sudo systemctl restart sintrop`
