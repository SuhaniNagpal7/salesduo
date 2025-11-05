const axios = require('axios');
const cheerio = require('cheerio');

async function scrapeAmazonProduct(asin) {
  try {
    const url = `https://www.amazon.in/dp/${asin}`;
    
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.5',
      'Accept-Encoding': 'gzip, deflate',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1'
    };

    const response = await axios.get(url, { headers });
    const $ = cheerio.load(response.data);

    let imageUrl = '';
    
    const landingImage = $('#landingImage');
    if (landingImage.length) {
      imageUrl = landingImage.attr('data-old-hires') || 
                 landingImage.attr('data-a-dynamic-image') || 
                 landingImage.attr('src') || '';
    }
    
    if (!imageUrl) {
      imageUrl = $('#imgBlkFront').attr('src') || '';
    }
    
    if (!imageUrl) {
      const firstImage = $('.imgTagWrapper img').first();
      imageUrl = firstImage.attr('data-old-hires') || 
                 firstImage.attr('src') || '';
    }

    const product = {
      asin: asin,
      title: $('#productTitle').text().trim() || '',
      price: $('.a-price-whole').first().text().trim() || '',
      image_url: imageUrl,
      brand: '',
      color: '',
      material: '',
      dimensions: '',
      size: '',
      back_style: '',
      special_feature: '',
      care_instructions: '',
      item_weight: '',
      frame_material: '',
      max_weight: '',
      style: '',
      description: '',
      features: []
    };

    $('.po-brand, .po-color, .po-material, .po-item_depth_width_height, .po-size, .po-back\\.style, .po-special_feature, .po-care_instructions, .po-seat\\.material_type').each(function() {
      const label = $(this).find('.a-span3').text().trim();
      const value = $(this).find('.a-span9').text().trim();
      
      if (label.includes('Brand')) product.brand = value;
      else if (label.includes('Colour') || label.includes('Color')) product.color = value;
      else if (label.includes('Material')) product.material = value;
      else if (label.includes('Product Dimensions')) product.dimensions = value;
      else if (label.includes('Size')) product.size = value;
      else if (label.includes('Back Style')) product.back_style = value;
      else if (label.includes('Special Feature')) product.special_feature = value;
      else if (label.includes('Product Care Instructions')) product.care_instructions = value;
      else if (label.includes('Seat Material Type')) product.material = product.material ? `${product.material}, ${value}` : value;
    });

    $('.a-normal tbody tr').each(function() {
      const label = $(this).find('.a-text-bold').text().trim();
      const value = $(this).find('.a-size-base').not('.a-text-bold').text().trim();
      
      if (label.includes('Item Weight')) product.item_weight = value;
      else if (label.includes('Frame Material')) product.frame_material = value;
      else if (label.includes('Maximum Weight Recommendation')) product.max_weight = value;
      else if (label.includes('Style')) product.style = value;
    });

    const features = [];
    $('#feature-bullets ul li').each(function() {
      const feature = $(this).find('.a-list-item').text().trim();
      if (feature) features.push(feature);
    });
    product.features = features;
    product.description = features.join(' ');

    const priceSymbol = $('.a-price-symbol').first().text().trim();
    if (priceSymbol && product.price) {
      product.price = `${priceSymbol}${product.price}`;
    }

    return product;
  } catch (error) {
    console.error('Scraping error:', error);
    throw new Error(`Failed to scrape product: ${error.message}`);
  }
}

module.exports = { scrapeAmazonProduct };

