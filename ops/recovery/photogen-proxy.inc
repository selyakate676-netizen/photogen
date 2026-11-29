proxy_pass http://127.0.0.1:3001;
proxy_http_version 1.1;
proxy_set_header Host photogenlab.ru;
proxy_set_header X-Forwarded-Host photogenlab.ru;
proxy_set_header X-Forwarded-Proto https;
proxy_set_header X-Forwarded-For $remote_addr;
# Headroom for session refresh; the previous 502 cause remains unproven.
proxy_buffer_size 16k;
proxy_buffers 4 16k;
proxy_busy_buffers_size 32k;
proxy_read_timeout 60s;
proxy_send_timeout 60s;
proxy_redirect http://photogenlab.ru/ https://photogenlab.ru/;
