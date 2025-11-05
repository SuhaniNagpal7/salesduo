const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { dbGet, dbRun, dbAll } = require('../config/database');
const { scrapeAmazonProduct } = require('../services/scraper');
const { optimizeProduct, optimizeSection } = require('../services/optimizer');
require('dotenv').config();

const router = express.Router();

router.get('/available-models', authenticateToken, (req, res) => {
  const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
  const hasOpenAI = !!process.env.OPENAI_API_KEY;
  
  const defaultModel = hasAnthropic ? 'claude-sonnet-4-20250514' : 'gpt-5-2025-08-07';
  
  res.json({
    defaultModel,
    availableModels: {
      anthropic: hasAnthropic,
      openai: hasOpenAI,
    },
  });
});

router.get('/', authenticateToken, async (req, res) => {
  try {
    const products = await dbAll(
      'SELECT * FROM products WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json(products);
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function sendSSE(res, event, data) {
  try {
    const jsonData = JSON.stringify(data);
    res.write(`event: ${event}\n`);
    res.write(`data: ${jsonData}\n\n`);
  } catch (error) {
    console.error('Error sending SSE:', error);
    res.write(`event: error\n`);
    res.write(`data: ${JSON.stringify({ error: 'Failed to send progress update' })}\n\n`);
  }
}

router.get('/add-stream', authenticateToken, async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');

  try {
    const { asin, model } = req.query;

    if (!asin || asin.length !== 10) {
      sendSSE(res, 'error', { error: 'Valid 10-character ASIN is required' });
      res.end();
      return;
    }

    const validModels = ['gpt-4o', 'gpt-5-2025-08-07', 'claude-sonnet-4-20250514'];
    const selectedModel = model && validModels.includes(model) ? model : 'gpt-4o';

    const existingProduct = await dbGet(
      'SELECT * FROM products WHERE user_id = ? AND asin = ?',
      [req.user.id, asin]
    );

    if (existingProduct) {
      sendSSE(res, 'error', { error: 'Product already exists in your collection' });
      res.end();
      return;
    }

    sendSSE(res, 'progress', { step: 'scraping', message: 'Scraping from Amazon...' });
    const scrapedData = await scrapeAmazonProduct(asin);

    sendSSE(res, 'progress', { step: 'storing', message: 'Storing to database...' });

    let optimizedData = null;
    try {
      sendSSE(res, 'progress', { step: 'optimizing', message: `Optimizing using ${selectedModel}...` });
      optimizedData = await optimizeProduct(scrapedData, selectedModel);
    } catch (optimizationError) {
      console.error('Optimization error:', optimizationError);
      console.warn('Continuing without optimization');
      sendSSE(res, 'progress', { step: 'optimizing', message: 'Optimization failed, continuing without optimization...' });
    }

    const result = await dbRun(
      `INSERT INTO products (
        user_id, asin, title, price, image_url, brand, color, material, 
        dimensions, size, back_style, special_feature, care_instructions,
        item_weight, frame_material, max_weight, style, description, features,
        optimized_title, optimized_bullets, optimized_description, keywords, optimized_at, model_used
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        scrapedData.asin,
        scrapedData.title,
        scrapedData.price,
        scrapedData.image_url,
        scrapedData.brand,
        scrapedData.color,
        scrapedData.material,
        scrapedData.dimensions,
        scrapedData.size,
        scrapedData.back_style,
        scrapedData.special_feature,
        scrapedData.care_instructions,
        scrapedData.item_weight,
        scrapedData.frame_material,
        scrapedData.max_weight,
        scrapedData.style,
        scrapedData.description,
        JSON.stringify(scrapedData.features),
        optimizedData?.optimized_title || null,
        optimizedData ? JSON.stringify(optimizedData.optimized_bullets) : null,
        optimizedData?.optimized_description || null,
        optimizedData?.keywords || null,
        optimizedData?.optimized_at || null,
        optimizedData?.model_used || null
      ]
    );

    const product = await dbGet(
      'SELECT * FROM products WHERE id = ?',
      [result.lastID]
    );

    const productId = result.lastID;
    const now = new Date().toISOString();

    await dbRun(
      `INSERT INTO product_versions (
        product_id, version_type, title, bullets, description, keywords, model_used, description_text, is_initial, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        'scraped',
        scrapedData.title,
        JSON.stringify(scrapedData.features),
        scrapedData.description,
        null,
        null,
        'Scraped from Amazon',
        0,
        now
      ]
    );

    if (optimizedData) {
      await dbRun(
        `INSERT INTO product_versions (
          product_id, version_type, title, bullets, description, keywords, model_used, description_text, is_initial, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          productId,
          'full',
          optimizedData.optimized_title,
          JSON.stringify(optimizedData.optimized_bullets),
          optimizedData.optimized_description,
          optimizedData.keywords ? JSON.stringify(optimizedData.keywords) : null,
          optimizedData.model_used,
          `Initial AI optimization using ${optimizedData.model_used}`,
          1,
          now
        ]
      );
    }

    sendSSE(res, 'progress', { step: 'completed', message: 'Completed!' });
    sendSSE(res, 'complete', { message: 'Product added successfully', product });
    res.end();
  } catch (error) {
    console.error('Add product error:', error);
    sendSSE(res, 'error', { error: error.message || 'Failed to add product. Please check the ASIN and try again.' });
    res.end();
  }
});

router.post('/add', authenticateToken, async (req, res) => {
  try {
    const { asin, model } = req.body;

    if (!asin || asin.length !== 10) {
      return res.status(400).json({ error: 'Valid 10-character ASIN is required' });
    }

    const validModels = ['gpt-4o', 'gpt-5-2025-08-07', 'claude-sonnet-4-20250514'];
    const selectedModel = model && validModels.includes(model) ? model : 'gpt-4o';

    const existingProduct = await dbGet(
      'SELECT * FROM products WHERE user_id = ? AND asin = ?',
      [req.user.id, asin]
    );

    if (existingProduct) {
      return res.status(400).json({ error: 'Product already exists in your collection' });
    }

    const scrapedData = await scrapeAmazonProduct(asin);

    let optimizedData = null;
    try {
      optimizedData = await optimizeProduct(scrapedData, selectedModel);
    } catch (optimizationError) {
      console.error('Optimization error:', optimizationError);
      console.warn('Continuing without optimization');
    }

    const result = await dbRun(
      `INSERT INTO products (
        user_id, asin, title, price, image_url, brand, color, material, 
        dimensions, size, back_style, special_feature, care_instructions,
        item_weight, frame_material, max_weight, style, description, features,
        optimized_title, optimized_bullets, optimized_description, keywords, optimized_at, model_used
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        scrapedData.asin,
        scrapedData.title,
        scrapedData.price,
        scrapedData.image_url,
        scrapedData.brand,
        scrapedData.color,
        scrapedData.material,
        scrapedData.dimensions,
        scrapedData.size,
        scrapedData.back_style,
        scrapedData.special_feature,
        scrapedData.care_instructions,
        scrapedData.item_weight,
        scrapedData.frame_material,
        scrapedData.max_weight,
        scrapedData.style,
        scrapedData.description,
        JSON.stringify(scrapedData.features),
        optimizedData?.optimized_title || null,
        optimizedData ? JSON.stringify(optimizedData.optimized_bullets) : null,
        optimizedData?.optimized_description || null,
        optimizedData?.keywords || null,
        optimizedData?.optimized_at || null,
        optimizedData?.model_used || null
      ]
    );

    const product = await dbGet(
      'SELECT * FROM products WHERE id = ?',
      [result.lastID]
    );

    const productId = result.lastID;
    const now = new Date().toISOString();

    await dbRun(
      `INSERT INTO product_versions (
        product_id, version_type, title, bullets, description, keywords, model_used, description_text, is_initial, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        'scraped',
        scrapedData.title,
        JSON.stringify(scrapedData.features),
        scrapedData.description,
        null,
        null,
        'Scraped from Amazon',
        0,
        now
      ]
    );

    if (optimizedData) {
      await dbRun(
        `INSERT INTO product_versions (
          product_id, version_type, title, bullets, description, keywords, model_used, description_text, is_initial, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          productId,
          'full',
          optimizedData.optimized_title,
          JSON.stringify(optimizedData.optimized_bullets),
          optimizedData.optimized_description,
          optimizedData.keywords ? JSON.stringify(optimizedData.keywords) : null,
          optimizedData.model_used,
          `Initial AI optimization using ${optimizedData.model_used}`,
          1,
          now
        ]
      );
    }

    res.status(201).json({
      message: 'Product added successfully',
      product
    });
  } catch (error) {
    console.error('Add product error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to add product. Please check the ASIN and try again.' 
    });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const product = await dbGet(
      'SELECT * FROM products WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/regenerate', authenticateToken, async (req, res) => {
  try {
    const { model, customGuidelines } = req.body;
    const productId = req.params.id;

    const product = await dbGet(
      'SELECT * FROM products WHERE id = ? AND user_id = ?',
      [productId, req.user.id]
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const validModels = ['gpt-4o', 'gpt-5-2025-08-07', 'claude-sonnet-4-20250514'];
    const selectedModel = model && validModels.includes(model) ? model : 'gpt-4o';

    const productData = {
      title: product.title,
      features: product.features,
      description: product.description,
      brand: product.brand,
      color: product.color,
      material: product.material,
      dimensions: product.dimensions,
      size: product.size,
    };

    const guidelinesToUse = customGuidelines || '';
    if (guidelinesToUse) {
      console.log(`[Full Regeneration] Custom guidelines:`, guidelinesToUse);
    }
    const optimizedData = await optimizeProduct(productData, selectedModel, guidelinesToUse);

    const descriptionText = customGuidelines 
      ? `Regenerated using ${selectedModel} with custom guidelines`
      : `Regenerated using ${selectedModel}`;

    const versionResult = await dbRun(
      `INSERT INTO product_versions (
        product_id, version_type, title, bullets, description, keywords, model_used, custom_guidelines, description_text, is_initial
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        'full',
        optimizedData.optimized_title,
        JSON.stringify(optimizedData.optimized_bullets),
        optimizedData.optimized_description,
        optimizedData.keywords ? JSON.stringify(optimizedData.keywords) : null,
        optimizedData.model_used,
        customGuidelines || null,
        descriptionText,
        0
      ]
    );
    
    console.log(`[Full Regeneration] Created new version with ID: ${versionResult.lastID}, type: full, description: ${descriptionText}`);

    await dbRun(
      `UPDATE products SET 
        optimized_title = ?, 
        optimized_bullets = ?, 
        optimized_description = ?, 
        keywords = ?, 
        optimized_at = ?, 
        model_used = ?
      WHERE id = ?`,
      [
        optimizedData.optimized_title,
        JSON.stringify(optimizedData.optimized_bullets),
        optimizedData.optimized_description,
        optimizedData.keywords,
        optimizedData.optimized_at,
        optimizedData.model_used,
        productId
      ]
    );

    const version = await dbGet(
      'SELECT * FROM product_versions WHERE id = ?',
      [versionResult.lastID]
    );

    res.status(201).json({
      message: 'Product regenerated successfully',
      version,
      product: await dbGet('SELECT * FROM products WHERE id = ?', [productId])
    });
  } catch (error) {
    console.error('Regenerate product error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to regenerate product' 
    });
  }
});

router.post('/:id/regenerate-section', authenticateToken, async (req, res) => {
  try {
    const { section, model, customGuidelines } = req.body;
    const productId = req.params.id;

    if (!section || !['title', 'bullets', 'description'].includes(section)) {
      return res.status(400).json({ error: 'Invalid section. Must be title, bullets, or description' });
    }

    const product = await dbGet(
      'SELECT * FROM products WHERE id = ? AND user_id = ?',
      [productId, req.user.id]
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const validModels = ['gpt-4o', 'gpt-5-2025-08-07', 'claude-sonnet-4-20250514'];
    const selectedModel = model && validModels.includes(model) ? model : 'gpt-4o';

    const productData = {
      title: product.title,
      features: product.features,
      description: product.description,
      brand: product.brand,
      color: product.color,
      material: product.material,
      dimensions: product.dimensions,
      size: product.size,
      optimized_title: product.optimized_title,
      optimized_bullets: product.optimized_bullets,
      optimized_description: product.optimized_description,
      keywords: product.keywords,
    };

    const guidelinesToUse = customGuidelines || '';
    if (guidelinesToUse) {
      console.log(`[Section Regeneration] Custom guidelines for ${section}:`, guidelinesToUse);
    }
    const optimizedData = await optimizeSection(productData, section, selectedModel, guidelinesToUse);

    const sectionLabels = {
      title: 'Title',
      bullets: 'Bullet Points',
      description: 'Description'
    };

    const descriptionText = customGuidelines
      ? `Regenerated ${sectionLabels[section]} using ${selectedModel} with custom guidelines`
      : `Regenerated ${sectionLabels[section]} using ${selectedModel}`;

    const versionData = {
      product_id: productId,
      version_type: section,
      title: section === 'title' ? optimizedData.optimized_title : null,
      bullets: section === 'bullets' ? JSON.stringify(optimizedData.optimized_bullets) : null,
      description: section === 'description' ? optimizedData.optimized_description : null,
      keywords: null,
      model_used: optimizedData.model_used,
      custom_guidelines: customGuidelines || null,
      description_text: descriptionText,
    };

    const versionResult = await dbRun(
      `INSERT INTO product_versions (
        product_id, version_type, title, bullets, description, keywords, model_used, custom_guidelines, description_text, is_initial
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        versionData.product_id,
        versionData.version_type,
        versionData.title,
        versionData.bullets,
        versionData.description,
        versionData.keywords,
        versionData.model_used,
        versionData.custom_guidelines,
        versionData.description_text,
        0
      ]
    );
    
    console.log(`[Section Regeneration] Created new version with ID: ${versionResult.lastID}, type: ${section}, description: ${descriptionText}`);

    const updateFields = {};
    if (section === 'title') updateFields.optimized_title = optimizedData.optimized_title;
    if (section === 'bullets') updateFields.optimized_bullets = JSON.stringify(optimizedData.optimized_bullets);
    if (section === 'description') updateFields.optimized_description = optimizedData.optimized_description;

    if (Object.keys(updateFields).length > 0) {
      const updateQuery = `UPDATE products SET ${Object.keys(updateFields).map((k, i) => `${k} = ?`).join(', ')}, optimized_at = ?, model_used = ? WHERE id = ?`;
      await dbRun(updateQuery, [
        ...Object.values(updateFields),
        new Date().toISOString(),
        optimizedData.model_used,
        productId
      ]);
    }

    const version = await dbGet(
      'SELECT * FROM product_versions WHERE id = ?',
      [versionResult.lastID]
    );

    res.status(201).json({
      message: `${section} regenerated successfully`,
      version,
      section: section,
      data: optimizedData
    });
  } catch (error) {
    console.error('Regenerate section error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to regenerate section' 
    });
  }
});

router.get('/:id/versions', authenticateToken, async (req, res) => {
  try {
    const productId = req.params.id;

    const product = await dbGet(
      'SELECT * FROM products WHERE id = ? AND user_id = ?',
      [productId, req.user.id]
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const versions = await dbAll(
      'SELECT * FROM product_versions WHERE product_id = ? ORDER BY created_at ASC',
      [productId]
    );

    const hasScrapedVersion = versions.some(v => v.version_type === 'scraped');
    if (!hasScrapedVersion && product.created_at) {
      const scrapedVersion = {
        id: `scraped-${productId}`,
        product_id: productId,
        version_type: 'scraped',
        title: product.title,
        bullets: product.features,
        description: product.description,
        keywords: null,
        model_used: null,
        custom_guidelines: null,
        description_text: 'Scraped from Amazon',
        is_initial: 0,
        created_at: product.created_at
      };
      versions.unshift(scrapedVersion);
    }

    res.json(versions);
  } catch (error) {
    console.error('Get versions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const product = await dbGet(
      'SELECT * FROM products WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    await dbRun('DELETE FROM products WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id
    ]);

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

