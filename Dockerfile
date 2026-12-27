FROM python:3.12-slim
WORKDIR /app
COPY . .
ENV PORT=8080
EXPOSE 8080
CMD ["python", "server.py", "--no-browser", "--host", "0.0.0.0"]
