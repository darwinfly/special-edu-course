FROM nginx:alpine

# Copy static assets to the default Nginx html directory
COPY index.html /usr/share/nginx/html/index.html
COPY index.css /usr/share/nginx/html/index.css
COPY app.js /usr/share/nginx/html/app.js
COPY courses.json /usr/share/nginx/html/courses.json

# Expose port 80
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
