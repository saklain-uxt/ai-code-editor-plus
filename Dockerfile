# Use Node.js as the base image
FROM node:20-slim

# Install system dependencies (Java, Python, C++, etc.)
RUN apt-get update && apt-get install -y \
    openjdk-17-jdk-headless \
    python3 \
    python3-pip \
    gcc \
    g++ \
    make \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy root package files
COPY package*.json ./

# Copy frontend and backend directories
COPY frontend ./frontend
COPY backend ./backend

# Install frontend dependencies and build
RUN npm install --prefix frontend
RUN npm run build --prefix frontend

# Install backend dependencies
RUN npm install --prefix backend

# Expose the port the app runs on
EXPOSE 8787

# Start the application
CMD ["npm", "start"]
