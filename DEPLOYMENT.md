# A/B Testing Platform - Deployment Guide

## 🚀 Quick Deployment Options

### Option 1: Docker (Recommended)

```bash
# Build and run with Docker Compose
docker-compose up --build

# Access at http://localhost:5000
```

### Option 2: Heroku

```bash
# Install Heroku CLI
npm install -g heroku

# Login to Heroku
heroku login

# Create app
heroku create your-ab-testing-app

# Set Node.js buildpack
heroku buildpacks:set heroku/nodejs

# Deploy
git push heroku main

# Open app
heroku open
```

### Option 3: Local Production

```bash
# Install dependencies
npm run install:all

# Build frontend
npm run build

# Start production server
npm run start

# Access at http://localhost:5000
```

### Option 4: AWS/DigitalOcean

```bash
# Build Docker image
docker build -t ab-testing-platform .

# Run container
docker run -p 80:5000 -d ab-testing-platform

# Access at http://your-server-ip
```

## 🔧 Environment Configuration

### Development (.env)
```env
PORT=5000
NODE_ENV=development
REACT_APP_API_URL=http://localhost:5000/api
```

### Production (.env)
```env
PORT=5000
NODE_ENV=production
REACT_APP_API_URL=https://your-domain.com/api
```

## 💾 Database

The app uses SQLite which creates a local database file. For production:

### SQLite (Default)
- File-based database
- No additional setup required
- Suitable for moderate usage

### PostgreSQL (For High Traffic)
```bash
# Install PostgreSQL adapter
npm install pg

# Update server/db/database.js to use PostgreSQL
```

## 🔒 Security Checklist

- [ ] Change default PORT if needed
- [ ] Set NODE_ENV=production
- [ ] Configure CORS for your domain
- [ ] Set up HTTPS in production
- [ ] Regular database backups
- [ ] Monitor server logs

## 📈 Scaling

### Horizontal Scaling
```bash
# Run multiple instances behind a load balancer
docker-compose up --scale app=3
```

### Database Scaling
- Switch to PostgreSQL for concurrent writes
- Add Redis for session caching
- Implement database connection pooling

## 🔍 Monitoring

### Health Checks
```bash
curl http://localhost:5000/api/health
```

### Logs
```bash
# View application logs
docker-compose logs -f app

# View database logs
docker-compose logs -f db
```

## 🛠️ Troubleshooting

### Common Issues

**Port already in use:**
```bash
# Kill process on port 5000
lsof -ti:5000 | xargs kill -9

# Or change port in .env
PORT=5001
```

**Database locked:**
```bash
# Reset database
npm run reset-db
```

**Build fails:**
```bash
# Clear npm cache
npm cache clean --force

# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

**Memory issues:**
```bash
# Increase Node.js memory limit
NODE_OPTIONS="--max-old-space-size=4096" npm start
```

## 📚 API Usage Examples

### Create Experiment
```bash
curl -X POST http://localhost:5000/api/experiments \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Button Color Test",
    "description": "Testing red vs blue CTA button",
    "crA": 0.10,
    "crB": 0.13,
    "nA": 2000,
    "nB": 2000,
    "alpha": 0.05,
    "tail": "two",
    "nSim": 1000
  }'
```

### Run Simulation
```bash
curl -X POST http://localhost:5000/api/experiments/1/simulate
```

### Get Results
```bash
curl http://localhost:5000/api/experiments/1
```

## 🔄 Updates & Maintenance

### Update Dependencies
```bash
# Update all packages
npm update

# Check for security vulnerabilities
npm audit

# Fix security issues
npm audit fix
```

### Database Migrations
```sql
-- Add new columns to experiments table
ALTER TABLE experiments ADD COLUMN newField TEXT DEFAULT '';
```

### Backup Database
```bash
# Copy SQLite file
cp server/db/experiments.db server/db/experiments.backup.db
```

## 🌐 Production Domains

### Custom Domain Setup
```nginx
# nginx.conf
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### SSL Certificate (Let's Encrypt)
```bash
# Install certbot
sudo apt install certbot

# Get certificate
sudo certbot --nginx -d your-domain.com
```

## 📞 Support

For deployment issues:
1. Check the logs: `docker-compose logs`
2. Verify environment variables
3. Test API endpoints with curl
4. Check database connectivity

---

## ✅ Deployment Checklist

- [ ] Environment variables configured
- [ ] Database initialized
- [ ] SSL certificate installed
- [ ] Domain configured
- [ ] Firewall rules set
- [ ] Monitoring enabled
- [ ] Backup strategy in place
- [ ] Documentation updated

**Your A/B Testing Platform is now production-ready!** 🎉