const OpenAI = require('openai');
const Anthropic = require('@anthropic-ai/sdk');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const openai = process.env.OPENAI_API_KEY ? new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
}) : null;

const anthropic = process.env.ANTHROPIC_API_KEY ? new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
}) : null;

const genAI = process.env.GOOGLE_API_KEY ? new GoogleGenerativeAI(process.env.GOOGLE_API_KEY) : null;

function getOptimizationPrompt(productData, customGuidelines = '') {
  const { title, features, description, brand, color, material, dimensions, size } = productData;
  
  const bulletPoints = Array.isArray(features) ? features : (features ? JSON.parse(features) : []);
  const bulletsText = bulletPoints.length > 0 ? bulletPoints.map((bp, i) => `${i + 1}. ${bp}`).join('\n') : 'No bullet points provided';
  
  const guidelinesSection = customGuidelines ? `\n\n**⚠️ CRITICAL: USER CUSTOM GUIDELINES - MUST FOLLOW THESE EXACTLY:**\n${customGuidelines}\n\n**IMPORTANT:** The above custom guidelines are REQUIRED and must be strictly followed. Please incorporate these guidelines into your optimization while following all Amazon SEO best practices.` : '';
  
  return `You are an expert Amazon product listing optimizer with deep knowledge of Amazon SEO best practices. Your task is to optimize an Amazon product listing to maximize conversions while remaining fully compliant with Amazon's policies.${guidelinesSection}

**Original Product Data:**
- Title: ${title || 'No title provided'}
- Brand: ${brand || 'Not specified'}
- Color: ${color || 'Not specified'}
- Material: ${material || 'Not specified'}
- Dimensions: ${dimensions || 'Not specified'}
- Size: ${size || 'Not specified'}
- Bullet Points:
${bulletsText}
- Description: ${description || 'No description provided'}

**Keyword Research Strategy:**
Think in terms of "short-tail" and "long-tail" keywords:

1. **Short-tail keywords**: Broad search terms (e.g., "furniture", "shoes") with high search volume but high competition. Use these strategically for visibility.

2. **Long-tail keywords**: Specific phrases (e.g., "water resistant lawn furniture", "vegan leather brown loafers") with lower search volume but higher conversion rates due to specific search intent.

Use a balanced mix of short-tail and long-tail keywords throughout your optimization. Short-tail keywords can increase visibility but may be harder to rank for, while long-tail phrases can drive conversions despite lower search volumes.

**Your Optimization Tasks:**

1. **Optimized Title (max 200 characters, recommended max 60 characters):**
   - MUST include the most important primary keywords naturally for easy search
   - Keywords should be searchable terms customers actually use
   - Start with the most critical information (product type, brand name)
   - Include brand name and product line if available
   - Add MORE DESCRIPTIVE information like color, size, material, key features, benefits, and use cases
   - Be detailed and specific - include multiple descriptive attributes that help customers understand the product
   - Put yourself in the customer's shoes - think about what they search for
   - Example: "Good Sleep Collection, Pillow Cases (Blue, Set of 2)" performs better than "Blue Pillow Cases"
   - Make it MORE DESCRIPTIVE - include material quality, key features, size variations, and use cases
   - Ensure the title is keyword-rich, readable, compelling, and follows Amazon SEO best practices
   - Maintain clarity and accuracy while prioritizing keyword inclusion and descriptive details

2. **Optimized Bullet Points (create 3-7 bullets, each 100-255 characters - make them LONGER and more detailed):**
   - Format: Each bullet point should follow the pattern "Tagline - Explanation"
     - Start with a bold, benefit-focused tagline (e.g., "Built to last", "Ultra-fast performance", "Premium quality")
     - Follow with a dash and EXTENSIVE, detailed, descriptive explanation (aim for 150-255 characters)
     - Example: "Built to last - Corning Gorilla Glass Victus+ on both front and back. IP67 rated water and dust resistance. Powerful Exynos 1480 processor for fast, flawless mobile experiences. Larger Vapor Chamber for heat control."
   - Make descriptions MUCH LONGER and MORE DESCRIPTIVE:
     - Include specific materials, technologies, and technical specifications in detail
     - Describe the tangible benefits and real-world applications extensively
     - Use vivid, compelling language that paints a complete picture
     - Explain HOW the feature works, WHY it matters, and WHAT problem it solves
     - Add extensive context about durability, performance, user experience, and practical benefits
     - Include multiple aspects of the feature - don't just state it, explain it thoroughly
     - Each bullet should be comprehensive and informative, not brief
     - Aim for maximum detail within the 255 character limit
   - Follow Amazon's bullet point guidelines:
     - Begin each bullet with a capital letter
     - Format as sentence fragments (no end punctuation)
     - Use semicolons to separate phrases within a single bullet when needed
     - Write numbers one to nine in full (except names, model numbers, measurements)
     - Include a space between digit and unit (e.g., "60 ml")
   - Highlight product features, benefits, and how the product meets customer needs
   - Each tagline should be impactful and capture the key benefit
   - The explanation should be comprehensive, descriptive, and specific
   - Avoid brand marketing stories
   - Maintain data consistency
   - Minimize duplication with title, description, or other attributes
   - Avoid subjective, performance, or comparative claims unless verifiable on packaging
   - Do not reference other products or compare to competitors
   - Use secondary keywords naturally throughout
   - Make each bullet clear, scannable, and conversion-focused

3. **Enhanced Product Description (300-500 words, structured in paragraphs - keep it concise but engaging):**
   - Write in multiple well-structured paragraphs (not one long block of text)
   - Create connection-building, exciting content that engages customers emotionally
   - Start with an engaging opening paragraph that hooks the reader and highlights the main value proposition
   - Use paragraph breaks to separate different aspects:
     - Opening hook paragraph
     - Key features and benefits paragraph
     - Technical specifications and details paragraph
     - Use cases and applications paragraph
     - Quality and durability paragraph
     - Closing call-to-action paragraph
   - Make it exciting and engaging:
     - Use vivid, descriptive language that creates excitement
     - Focus on the transformation or experience the product provides
     - Build emotional connection by addressing customer desires and pain points
     - Use storytelling elements that make customers imagine using the product
     - Avoid being verbose - be concise but impactful
   - Use secondary keywords to expand on features and benefits naturally
   - Include details about:
     - Materials and their quality
     - Colors and styling options
     - Quantities and what's included
     - Sizes and dimensions (with context on why they matter)
     - Care instructions
     - Warranty information
   - Write naturally - avoid keyword stuffing (using a key phrase once is usually enough)
   - Use keyword variations and weave in valuable phrases naturally
   - Ensure information is relevant and valuable to customers
   - Be persuasive and marketing-focused while remaining compliant with Amazon guidelines
   - Tell a compelling, exciting story that helps customers visualize the product in their life

4. **Backend Search Terms (3-5 keywords as comma-separated list):**
   - Generate relevant keywords that customers might use to search for this product
   - Include both short-tail and long-tail keywords
   - These will be used for backend search optimization (not visible to customers but helps with ranking)
   - Focus on searchable terms that customers actually use
   - Include long-tail keywords where appropriate

**Important Guidelines:**
- Do NOT use keyword stuffing - repeating keywords unnaturally hurts rankings
- Write naturally and provide valuable information customers seek
- If you use a key phrase once, you probably don't need to use it again
- Focus on keyword variations and natural integration
- Ensure all content complies with Amazon's policies

**Output Format:**
CRITICAL JSON REQUIREMENTS:
1. You MUST return ONLY valid JSON - NO markdown code blocks, NO triple backticks with json or triple backticks, NO text before or after
2. The response MUST start with { and end with }
3. NO trailing commas anywhere (not after last array item, not after last object property)
4. ALL strings MUST be properly escaped - use backslash n for newlines, escape all quotes with backslash quote
5. Keep descriptions reasonably concise (300-500 words max) - be detailed but not excessively long
6. The JSON MUST be parseable by JSON.parse() without any modifications

Return a valid JSON object with this EXACT structure:
{
  "optimized_title": "the optimized title here (max 200 chars, ideally max 60)",
  "optimized_bullets": ["bullet 1 (100-255 chars, descriptive)", "bullet 2", "bullet 3"],
  "optimized_description": "the enhanced description here (300-500 words, structured paragraphs)",
  "keywords": "keyword1, keyword2, keyword3, keyword4, keyword5"
}

REMEMBER: Return ONLY the JSON object, nothing else. No markdown, no code blocks, no explanations.

IMPORTANT FORMATTING RULES:
- Return ONLY the raw JSON object
- Do NOT wrap it in markdown code blocks (no triple backticks with json or triple backticks)
- Do NOT add any text before or after the JSON
- Do NOT include trailing commas in arrays or objects
- Ensure all strings are properly escaped
- Ensure all arrays are properly closed with ]
- Ensure all objects are properly closed with }
- The JSON must be parseable by JSON.parse() without any modifications

Start your response with { and end with }.`;
}

async function optimizeWithGPT4o(productData, customGuidelines = '') {
  if (!openai) {
    throw new Error('OpenAI API key not configured');
  }
  
  const prompt = productData.customPrompt || getOptimizationPrompt(productData, customGuidelines);
  
    const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
        role: 'system',
        content: 'You are an expert Amazon product listing optimizer. CRITICAL: You MUST respond with ONLY raw valid JSON - no markdown code blocks (no triple backticks with json or triple backticks), no text before or after, no trailing commas. The response must start with { and end with } and be directly parseable by JSON.parse(). Keep descriptions concise (300-500 words max).',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.7,
    max_tokens: 12000,
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content.trim();
  return parseOptimizationResponse(content);
}

async function optimizeWithGPT5(productData, customGuidelines = '') {
  if (!openai) {
    throw new Error('OpenAI API key not configured');
  }
  
  const prompt = productData.customPrompt || getOptimizationPrompt(productData, customGuidelines);
  
  const response = await openai.chat.completions.create({
    model: 'gpt-5-2025-08-07',
    messages: [
      {
        role: 'system',
        content: 'You are an expert Amazon product listing optimizer. You MUST respond with ONLY raw valid JSON - no markdown code blocks (no ```json or ```), no text before or after, no trailing commas. The response must start with { and end with } and be directly parseable by JSON.parse().',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    reasoning_effort: 'medium',
    verbosity: 'low',
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content.trim();
  return parseOptimizationResponse(content);
}

async function optimizeWithClaude(productData, customGuidelines = '') {
  if (!anthropic) {
    throw new Error('Anthropic API key not configured');
  }
  
  const prompt = productData.customPrompt || getOptimizationPrompt(productData, customGuidelines);
  
    const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 12000,
    system: 'You are an expert Amazon product listing optimizer. CRITICAL: You MUST respond with ONLY valid JSON - no markdown, no code blocks, no text before or after. The JSON must start with { and end with }. All strings must be properly escaped. NO trailing commas. The response must be directly parseable by JSON.parse(). Keep descriptions concise (300-500 words max).',
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
  });

  const content = message.content[0].text.trim();
  return parseOptimizationResponse(content);
}

async function optimizeWithGemini(productData) {
  if (!genAI) {
    throw new Error('Google API key not configured');
  }
  
  const prompt = getOptimizationPrompt(productData);
  
    const model = genAI.getGenerativeModel({ 
    model: 'gemini-1.5-pro',
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 8000,
      responseMimeType: 'application/json',
    },
  });
  
  const result = await model.generateContent(prompt);
  const response = result.response;
  const content = response.text().trim();
  return parseOptimizationResponse(content);
}

function parseOptimizationResponse(content) {
  let optimizedData;
  
  function escapeJsonStringNewlines(jsonString) {
    let result = '';
    let inString = false;
    let escapeNext = false;
    
    for (let i = 0; i < jsonString.length; i++) {
      const char = jsonString[i];
      
      if (escapeNext) {
        result += char;
        escapeNext = false;
        continue;
      }
      
      if (char === '\\') {
        result += char;
        escapeNext = true;
        continue;
      }
      
      if (char === '"') {
        inString = !inString;
        result += char;
        continue;
      }
      
      if (inString) {
        if (char === '\n') {
          result += '\\n';
        } else if (char === '\r') {
          if (i + 1 < jsonString.length && jsonString[i + 1] === '\n') {
            result += '\\n';
            i++;
          } else {
            result += '\\r';
          }
        } else if (char === '\t') {
          result += '\\t';
        } else if (char === '\b') {
          result += '\\b';
        } else if (char === '\f') {
          result += '\\f';
        } else if (char === '\u0000') {
          result += '\\u0000';
        } else {
          result += char;
        }
      } else {
        result += char;
      }
    }
    
    return result;
  }
  
  try {
    let cleanedContent = content.trim();

    cleanedContent = cleanedContent.replace(/^```json\s*/i, '');
    cleanedContent = cleanedContent.replace(/^```\s*/g, '');
    cleanedContent = cleanedContent.replace(/```\s*$/g, '');
    cleanedContent = cleanedContent.trim();
    
    const firstBrace = cleanedContent.indexOf('{');
    const lastBrace = cleanedContent.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleanedContent = cleanedContent.substring(firstBrace, lastBrace + 1);
    }
    
    cleanedContent = escapeJsonStringNewlines(cleanedContent);
    
    cleanedContent = cleanedContent.replace(/,(\s*[}\]])/g, '$1');
    
    optimizedData = JSON.parse(cleanedContent);
  } catch (parseError) {
    console.error('Failed to parse optimization response:', parseError.message);
    console.error('Response content length:', content.length);
    console.error('Response content (first 1000 chars):', content.substring(0, 1000));
    console.error('Response content (last 1000 chars):', content.substring(Math.max(0, content.length - 1000)));
    
    try {
      let cleanedContent = content.trim();
      
      cleanedContent = cleanedContent.replace(/^```json\s*/i, '');
      cleanedContent = cleanedContent.replace(/^```\s*/g, '');
      cleanedContent = cleanedContent.replace(/```\s*$/g, '');
      cleanedContent = cleanedContent.trim();
      
      const firstBrace = cleanedContent.indexOf('{');
      const lastBrace = cleanedContent.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        cleanedContent = cleanedContent.substring(firstBrace, lastBrace + 1);
      }
      
      cleanedContent = escapeJsonStringNewlines(cleanedContent);
      
      cleanedContent = cleanedContent.replace(/,(\s*[}\]])/g, '$1');
      
      if (parseError.message.includes('position')) {
        const match = parseError.message.match(/position (\d+)/);
        if (match) {
          const pos = parseInt(match[1]);
          const start = Math.max(0, pos - 100);
          const end = Math.min(cleanedContent.length, pos + 100);
          console.error(`Retry: Problem area around position ${pos}:`, JSON.stringify(cleanedContent.substring(start, end)));
        }
      }
      
      optimizedData = JSON.parse(cleanedContent);
    } catch (retryError) {
      console.error('Retry parsing also failed:', retryError.message);
      if (retryError.message.includes('position')) {
        const match = retryError.message.match(/position (\d+)/);
        if (match) {
          const pos = parseInt(match[1]);
          const start = Math.max(0, pos - 100);
          const end = Math.min(content.length, pos + 100);
          console.error(`Final problem area around position ${pos}:`, JSON.stringify(content.substring(start, end)));
        }
      }
      throw new Error('Failed to parse optimization response - LLM did not return valid JSON');
    }
  }

  const result = {
    optimized_at: new Date().toISOString(),
  };

  if (optimizedData.optimized_title) {
    result.optimized_title = optimizedData.optimized_title;
  }
  if (optimizedData.optimized_bullets) {
    result.optimized_bullets = Array.isArray(optimizedData.optimized_bullets) 
      ? optimizedData.optimized_bullets 
      : [];
  }
  if (optimizedData.optimized_description) {
    result.optimized_description = optimizedData.optimized_description;
  }
  if (optimizedData.keywords) {
    result.keywords = optimizedData.keywords;
  }

  if (!result.optimized_title && !result.optimized_bullets && !result.optimized_description) {
    throw new Error('Invalid optimization response structure - no valid fields found');
  }

  return result;
}

async function optimizeProduct(productData, model = 'gpt-4o', customGuidelines = '') {
  try {
    const { title, features, description } = productData;
    
    if (!title && !description) {
      throw new Error('Product data is insufficient for optimization');
    }

    let result;
    switch (model) {
      case 'gpt-4o':
        result = await optimizeWithGPT4o(productData, customGuidelines);
        break;
      case 'gpt-5-2025-08-07':
        result = await optimizeWithGPT5(productData, customGuidelines);
        break;
      case 'claude-sonnet-4-20250514':
        result = await optimizeWithClaude(productData, customGuidelines);
        break;
      default:
        throw new Error(`Unsupported model: ${model}`);
    }

    return {
      ...result,
      model_used: model,
    };
  } catch (error) {
    console.error(`Optimization error with ${model}:`, error);
    throw new Error(`Failed to optimize product with ${model}: ${error.message}`);
  }
}

async function optimizeSection(productData, section, model = 'gpt-4o', customGuidelines = '') {
  try {
    if (customGuidelines) {
      console.log(`[optimizeSection] Processing ${section} with custom guidelines:`, customGuidelines.substring(0, 200));
    }
    const { 
      title, 
      features, 
      description, 
      optimized_title, 
      optimized_bullets, 
      optimized_description,
      brand,
      color,
      material,
      dimensions,
      size,
      keywords
    } = productData;
    
    const currentTitle = optimized_title || title;
    const currentBullets = optimized_bullets || features;
    const currentDescription = optimized_description || description;
    
    const bulletsArray = typeof currentBullets === 'string' ? JSON.parse(currentBullets) : currentBullets;
    const bulletsText = Array.isArray(bulletsArray) ? bulletsArray.join('\n') : (bulletsArray || 'No bullet points provided');
    
    const sectionPrompts = {
      title: `You are an expert Amazon product listing optimizer. Optimize ONLY the product title based on the COMPLETE product context below.

**Complete Product Context:**
- Current Title: ${currentTitle || 'No title provided'}
- Brand: ${brand || 'Not specified'}
- Color: ${color || 'Not specified'}
- Material: ${material || 'Not specified'}
- Dimensions: ${dimensions || 'Not specified'}
- Size: ${size || 'Not specified'}
- Current Bullet Points: ${bulletsText}
- Current Description: ${currentDescription || 'No description provided'}
- Keywords: ${keywords ? (typeof keywords === 'string' ? keywords : JSON.stringify(keywords)) : 'Not specified'}

${customGuidelines ? `**⚠️⚠️⚠️ CRITICAL: USER CUSTOM GUIDELINES - THESE OVERRIDE ALL DEFAULT INSTRUCTIONS ⚠️⚠️⚠️**\n${customGuidelines}\n\n**ABSOLUTE REQUIREMENT:** The above custom guidelines MUST be followed EXACTLY. If the guidelines specify length requirements, those override the default max 200 characters mentioned below. If guidelines specify a different approach, use that approach. These custom guidelines take PRIORITY over all other instructions.\n\n` : ''}

**Your Task:**
Create an optimized product title${customGuidelines ? '' : ' (max 200 characters, recommended max 60)'}:
- Start with the most critical information (product type, brand name)
- Include brand name and product line if available
- Add MORE DESCRIPTIVE information like color, size, material, key features, benefits, and use cases
- Be detailed and specific - include multiple descriptive attributes
- Ensure the title is keyword-rich, readable, compelling, and follows Amazon SEO best practices
- Consider the full product context including current bullets and description
${customGuidelines ? `\n**REMINDER:** The custom guidelines specified above MUST be followed. If they specify length (e.g., "double the length"), make the title that length. If they specify other requirements, follow those exactly.\n` : ''}

**Output Format:**
Return ONLY valid JSON:
{
  "optimized_title": "the optimized title here"
}`,
      bullets: `You are an expert Amazon product listing optimizer. Optimize ONLY the bullet points based on the COMPLETE product context below.

**Complete Product Context:**
- Current Title: ${currentTitle || 'No title provided'}
- Brand: ${brand || 'Not specified'}
- Color: ${color || 'Not specified'}
- Material: ${material || 'Not specified'}
- Dimensions: ${dimensions || 'Not specified'}
- Size: ${size || 'Not specified'}
- Current Bullet Points: ${bulletsText}
- Current Description: ${currentDescription || 'No description provided'}
- Keywords: ${keywords ? (typeof keywords === 'string' ? keywords : JSON.stringify(keywords)) : 'Not specified'}

${customGuidelines ? `**⚠️⚠️⚠️ CRITICAL: USER CUSTOM GUIDELINES - THESE OVERRIDE ALL DEFAULT INSTRUCTIONS ⚠️⚠️⚠️**\n${customGuidelines}\n\n**ABSOLUTE REQUIREMENT:** The above custom guidelines MUST be followed EXACTLY. If the guidelines specify length requirements, those override the default 100-255 characters mentioned below. If guidelines specify a different approach, use that approach. These custom guidelines take PRIORITY over all other instructions.\n\n` : ''}

**Your Task:**
Create 3-7 optimized bullet points${customGuidelines ? '' : ' (each 100-255 characters, make them LONGER and more detailed)'}:
- Format: Each bullet point should follow the pattern "Tagline - Explanation"
- Start with a bold, benefit-focused tagline
- Follow with EXTENSIVE, detailed, descriptive explanation${customGuidelines ? '' : ' (aim for 150-255 characters)'}
- Include specific materials, technologies, and technical specifications in detail
- Describe tangible benefits and real-world applications extensively
- Use vivid, compelling language
- Explain HOW the feature works, WHY it matters, and WHAT problem it solves
- Follow Amazon's bullet point guidelines (sentence fragments, no end punctuation)
- Consider the full product context including title, description, and specs
${customGuidelines ? `\n**REMINDER:** The custom guidelines specified above MUST be followed. If they specify length (e.g., "double the length"), make the bullets that length. If they specify other requirements, follow those exactly.\n` : ''}

**Output Format:**
CRITICAL: Return ONLY valid JSON - NO markdown, NO code blocks, NO text before or after. MUST start with { and end with }. NO trailing commas. All strings must be properly escaped.

{
  "optimized_bullets": ["bullet 1", "bullet 2", "bullet 3"]
}`,
      description: `You are an expert Amazon product listing optimizer. Optimize ONLY the product description based on the COMPLETE product context below.

**Complete Product Context:**
- Current Title: ${currentTitle || 'No title provided'}
- Brand: ${brand || 'Not specified'}
- Color: ${color || 'Not specified'}
- Material: ${material || 'Not specified'}
- Dimensions: ${dimensions || 'Not specified'}
- Size: ${size || 'Not specified'}
- Current Bullet Points: ${bulletsText}
- Current Description: ${currentDescription || 'No description provided'}
- Keywords: ${keywords ? (typeof keywords === 'string' ? keywords : JSON.stringify(keywords)) : 'Not specified'}

${customGuidelines ? `**⚠️⚠️⚠️ CRITICAL: USER CUSTOM GUIDELINES - THESE OVERRIDE ALL DEFAULT INSTRUCTIONS ⚠️⚠️⚠️**\n${customGuidelines}\n\n**ABSOLUTE REQUIREMENT:** The above custom guidelines MUST be followed EXACTLY. If the guidelines specify length requirements, those override the default 400-800 words mentioned below. If guidelines specify a different approach, use that approach. These custom guidelines take PRIORITY over all other instructions.\n\n` : ''}

**Your Task:**
Create an enhanced product description${customGuidelines ? '' : ' (400-800 words, structured in paragraphs)'}:
- Write in multiple well-structured paragraphs
- Create connection-building, exciting content that engages customers emotionally
- Start with an engaging opening paragraph that hooks the reader
- Use paragraph breaks to separate different aspects (hook, features, specs, use cases, quality, closing)
- Use vivid, descriptive language that creates excitement
- Focus on transformation or experience the product provides
- Build emotional connection
- Avoid being verbose - be concise but impactful
- Consider the full product context including title, bullets, and specs
${customGuidelines ? `\n**REMINDER:** The custom guidelines specified above MUST be followed. If they specify length (e.g., "double the length"), make the description that length. If they specify other requirements, follow those exactly.\n` : ''}

**Output Format:**
CRITICAL: Return ONLY valid JSON - NO markdown, NO code blocks, NO text before or after. MUST start with { and end with }. NO trailing commas. All strings must be properly escaped. Keep description concise (300-500 words max).

{
  "optimized_description": "the enhanced description here"
}`
    };

    const prompt = sectionPrompts[section];
    if (!prompt) {
      throw new Error(`Invalid section: ${section}`);
    }

    if (customGuidelines) {
      console.log(`[optimizeSection] Prompt for ${section} includes custom guidelines:`, customGuidelines.substring(0, 100));
      console.log(`[optimizeSection] Prompt length: ${prompt.length} characters`);
      console.log(`[optimizeSection] Prompt contains guidelines: ${prompt.includes(customGuidelines.substring(0, 50))}`);
    }

    let result;
    switch (model) {
      case 'gpt-4o':
        result = await optimizeWithGPT4o({ ...productData, customPrompt: prompt });
        break;
      case 'gpt-5-2025-08-07':
        result = await optimizeWithGPT5({ ...productData, customPrompt: prompt });
        break;
      case 'claude-sonnet-4-20250514':
        result = await optimizeWithClaude({ ...productData, customPrompt: prompt });
        break;
      default:
        throw new Error(`Unsupported model: ${model}`);
    }

    return {
      ...result,
      model_used: model,
      section: section,
    };
  } catch (error) {
    console.error(`Section optimization error with ${model}:`, error);
    throw new Error(`Failed to optimize ${section} with ${model}: ${error.message}`);
  }
}

module.exports = { optimizeProduct, optimizeSection };
