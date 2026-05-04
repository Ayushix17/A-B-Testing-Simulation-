# Use Node.js 18 Alpine for smaller image size
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/

# Install all dependencies
RUN npm run install:all

# Copy source code
COPY . .

# Build the client
RUN npm run build

# Expose port
EXPOSE 5000

# Start the application
CMD ["npm", "start"]