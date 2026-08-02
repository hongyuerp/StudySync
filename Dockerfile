# StudySync is a static HTML/CSS/JavaScript application.
# Pin the base image version for reproducible builds.
FROM nginx:1.27-alpine

# Pull in the latest Alpine security patches for the base image's OS
# packages (openssl, libxml2, etc). The nginx:1.27-alpine tag itself only
# rebuilds on nginx releases, so this closes the gap for CVEs disclosed
# since that build — required for the Trivy scan stage to pass cleanly.
RUN apk update && apk upgrade --no-cache

# Replace the default Nginx configuration and website.
RUN rm -rf /usr/share/nginx/html/*
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/index.html
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js

# Copy config template. Nginx's official entrypoint will process files in
# /etc/nginx/templates/, substitute ${ENV_VAR} placeholders with actual
# environment variables, and write the output to the directory specified
# by NGINX_ENVSUBST_OUTPUT_DIR (below).
COPY config.js.template /etc/nginx/templates/config.js.template

# Redirect envsubst output to the web root so config.js is served alongside
# index.html, css/, and js/. Without this, the default output goes to
# /etc/nginx/conf.d/ which is for nginx configs, not static content.
ENV NGINX_ENVSUBST_OUTPUT_DIR=/usr/share/nginx/html

EXPOSE 80

# Verify that Nginx is serving the application.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
