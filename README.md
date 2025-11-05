# Amazon Product Listing Optimizer

A web application that uses AI models (GPT-4o, GPT-5, or Claude Sonnet 4) to optimize Amazon product listings. The app scrapes product details from Amazon, generates improved titles, bullet points, descriptions, and keyword suggestions using AI, and stores optimization history for tracking improvements over time.

## Tech Stack

- **Backend**: Node.js (Express.js)
- **Frontend**: React
- **Database**: MySQL

## Setup

### Backend

1. Navigate to backend directory:
```bash
cd backend
npm install
```

2. Create `.env` file in the backend directory:
```env
PORT=8001
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=amazon_optimizer
JWT_SECRET=your_jwt_secret_key
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key
```

3. Create MySQL database:
```bash
mysql -u root -p
CREATE DATABASE amazon_optimizer;
```

4. Start server:
```bash
npm start
```

The backend will run on `http://localhost:8001`

### Frontend

1. Navigate to frontend directory:
```bash
cd frontend
npm install
```

2. Start development server:
```bash
npm start
```

The frontend will run on `http://localhost:3001`

## How It Works

### 1. Product Scraping
When a user enters an Amazon ASIN (10-character product identifier), the backend:
- Fetches the product page from Amazon using Cheerio
- Extracts: title, bullet points (features), description, price, image, and specifications
- Stores the original scraped data in the database

### 2. AI Optimization
The scraped data is sent to an AI model (GPT-4o, GPT-5, or Claude Sonnet 4) which:
- **Optimizes Title**: Creates keyword-rich, readable titles (max 200 chars, recommended 60)
- **Rewrites Bullet Points**: Formats as clear, concise feature highlights (100-255 chars each)
- **Enhances Description**: Generates persuasive, compliant descriptions (300-500 words)
- **Suggests Keywords**: Provides 3-5 relevant keywords for backend search optimization

The AI follows Amazon SEO best practices and policy compliance guidelines.

### 3. Data Storage
All data is stored in MySQL with timestamps:
- **Products Table**: Stores original scraped data and latest optimized versions
- **Product Versions Table**: Maintains complete history of all optimizations
- Each regeneration creates a new version entry with timestamp
- Tracks which AI model was used and any custom guidelines provided

### 4. User Interface
- **Products Page**: Lists all products with optimized titles displayed
- **Product Detail Page**: Shows product info with version selector to view different optimizations
- **Compare Page**: Side-by-side comparison of any two versions (original vs optimized, or any two versions)

## Features

✅ **Scrape Amazon products** by ASIN  
✅ **AI-optimized content**: Title, bullet points, description, keywords  
✅ **Side-by-side comparison** of original vs optimized versions  
✅ **Version history** with timestamps for tracking improvements  
✅ **Multiple AI models**: GPT-4o, GPT-5, Claude Sonnet 4  
✅ **User authentication** with JWT tokens  
✅ **Custom guidelines** for optimization preferences  
✅ **Section-specific regeneration** (regenerate only title, bullets, or description)  

## Usage

1. **Sign up / Login**: Create an account or login with existing credentials
2. **Add Product**: Click "Add Product" button, enter Amazon ASIN (10 characters)
3. **Select AI Model**: Choose from GPT-4o, GPT-5, or Claude Sonnet 4
4. **Automatic Optimization**: System scrapes product and generates optimized content
5. **View Product**: Click on any product card to see optimized content
6. **Compare Versions**: Use version dropdown to view different optimizations, or click "Compare" for side-by-side view
7. **Regenerate**: Option to regenerate full product or specific sections with custom guidelines

## Future Scope

The following features are planned for future implementation:

- **Image Optimization**: Integrate image optimization using Google's Gemini 2.5 Flash Image model (Nano Banana) to enhance product images for better Amazon listing performance. This feature was planned but not implemented due to API credit limitations.


## API Endpoints

### Authentication
- `POST /api/auth/signup` - Create new user account
- `POST /api/auth/login` - Login with email and password

### Products
- `GET /api/products` - Get all products for authenticated user
- `GET /api/products/:id` - Get single product by ID
- `GET /api/products/:id/versions` - Get all versions for a product
- `POST /api/products/add` - Add product by ASIN (scrapes and optimizes)
- `POST /api/products/:id/regenerate` - Regenerate full product
- `POST /api/products/:id/regenerate-section` - Regenerate specific section
- `DELETE /api/products/:id` - Delete a product
