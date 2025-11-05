import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './ProductDetail.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8001/api';

const safeJsonParse = (value) => {
  if (!value) return null;
  if (typeof value !== 'string') return value;
  try {
    const parsed = JSON.parse(value);
    return parsed;
  } catch (e) {
    return value;
  }
};

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [regeneratingSection, setRegeneratingSection] = useState(null);
  const [selectedModel, setSelectedModel] = useState('gpt-4o');
  const [customGuidelines, setCustomGuidelines] = useState('');
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    fetchProduct();
    fetchVersions();
    fetchDefaultModel();
  }, [id]);

  const fetchDefaultModel = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/products/available-models`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data.defaultModel) {
        setSelectedModel(response.data.defaultModel);
      }
    } catch (error) {
      console.error('Error fetching default model:', error);
      setSelectedModel('gpt-5-2025-08-07');
    }
  };

  const fetchProduct = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/products/${id}`);
      setProduct(response.data);
      setError('');
    } catch (error) {
      console.error('Error fetching product:', error);
      setError('Failed to load product details');
    } finally {
      setLoading(false);
    }
  };

  const fetchVersions = async (preserveSelection = false) => {
    try {
      const response = await axios.get(`${API_URL}/products/${id}/versions`);
      setVersions(response.data);
      if (!preserveSelection) {
        if (response.data.length > 0) {
          const initialVersion = response.data.find(v => v.is_initial === 1) 
            || response.data.find(v => v.version_type === 'full')
            || response.data[response.data.length - 1];
          setSelectedVersionId(initialVersion ? initialVersion.id : null);
        } else {
          setSelectedVersionId(null);
        }
      }
    } catch (error) {
      console.error('Error fetching versions:', error);
      setVersions([]);
      if (!preserveSelection) {
        setSelectedVersionId(null);
      }
    }
  };

  const handleRegenerateFull = async () => {
    setRegenerating(true);
    try {
      const response = await axios.post(`${API_URL}/products/${id}/regenerate`, {
        model: selectedModel,
        customGuidelines: customGuidelines || null
      });
      setShowRegenModal(false);
      fetchDefaultModel();
      setCustomGuidelines('');
      await fetchProduct();
      const newVersionId = response.data?.version?.id;
      if (newVersionId) {
        await fetchVersions(true);
        setTimeout(() => {
          setSelectedVersionId(newVersionId);
        }, 100);
      } else {
        await fetchVersions();
      }
    } catch (error) {
      console.error('Error regenerating product:', error);
      setError(error.response?.data?.error || 'Failed to regenerate product');
    } finally {
      setRegenerating(false);
    }
  };

  const handleRegenerateSection = async (section) => {
    if (!section || !['title', 'bullets', 'description'].includes(section)) {
      setError('Invalid section selected');
      return;
    }
    setRegenerating(true);
    try {
      const response = await axios.post(`${API_URL}/products/${id}/regenerate-section`, {
        section: section,
        model: selectedModel,
        customGuidelines: customGuidelines || null
      });
      setShowSectionModal(false);
      setRegeneratingSection(null);
      setCustomGuidelines('');
      await fetchProduct();
      const newVersionId = response.data?.version?.id;
      if (newVersionId) {
        await fetchVersions(true);
        setTimeout(() => {
          setSelectedVersionId(newVersionId);
        }, 100);
      } else {
        await fetchVersions();
      }
    } catch (error) {
      console.error('Error regenerating section:', error);
      setError(error.response?.data?.error || 'Failed to regenerate section');
    } finally {
      setRegenerating(false);
    }
  };

  const handleDeleteClick = () => {
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    try {
      await axios.delete(`${API_URL}/products/${id}`);
      navigate('/products');
    } catch (error) {
      console.error('Error deleting product:', error);
      setShowDeleteModal(false);
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteModal(false);
  };

  const handleSectionHover = (section) => {
    setRegeneratingSection(section);
  };

  const handleSectionLeave = () => {
    if (!showSectionModal) {
      setRegeneratingSection(null);
    }
  };

  const handleSectionClick = (section) => {
    if (!section || !['title', 'bullets', 'description'].includes(section)) {
      setError('Invalid section selected');
      return;
    }
    setRegeneratingSection(section);
    setShowSectionModal(true);
    setCustomGuidelines('');
    fetchDefaultModel();
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getVersionName = (version, index) => {
    if (version.version_type === 'scraped' || (typeof version.id === 'string' && version.id.startsWith('scraped-'))) {
      return 'Scraped';
    }
    
    if (version.version_type === 'full') {
      if (version.is_initial === 1) {
        return 'Initial';
      }
      const fullRegenerations = versions
        .slice(0, index)
        .filter(v => v.version_type === 'full' && v.is_initial === 0);
      const regenerationNumber = fullRegenerations.length + 1;
      return `Regenerated ${regenerationNumber}`;
    }
    
    const sectionLabels = {
      title: 'Title',
      bullets: 'Bullets',
      description: 'Description'
    };
    const sectionLabel = sectionLabels[version.version_type] || version.version_type;
    
    const sectionRegenerations = versions
      .slice(0, index)
      .filter(v => v.version_type === version.version_type);
    const regenerationNumber = sectionRegenerations.length + 1;
    return `${sectionLabel} Regenerated ${regenerationNumber}`;
  };

  if (loading) {
    return (
      <div className="product-detail-container">
        <div className="loading">Loading product details...</div>
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className="product-detail-container">
        <div className="error-message">{error || 'Product not found'}</div>
        <button onClick={() => navigate('/products')} className="back-button">
          Back to Products
        </button>
      </div>
    );
  }

  if (!product) return null;

  const selectedVersion = versions.find(v => {
    if (typeof selectedVersionId === 'string' && selectedVersionId.startsWith('scraped-')) {
      return v.id === selectedVersionId || (v.version_type === 'scraped' && !v.id);
    }
    return v.id === selectedVersionId;
  });
  
  let displayTitle = product.title;
  let displayBullets = product.features ? safeJsonParse(product.features) : [];
  if (!Array.isArray(displayBullets)) {
    displayBullets = [];
  }
  let displayDescription = product.description;
  let displayKeywords = null;

  if (selectedVersion) {
    if (selectedVersion.version_type === 'scraped') {
      displayTitle = selectedVersion.title || product.title;
      const parsedBullets = safeJsonParse(selectedVersion.bullets);
      displayBullets = Array.isArray(parsedBullets) ? parsedBullets : displayBullets;
      displayDescription = selectedVersion.description || product.description;
      displayKeywords = null;
    } else if (selectedVersion.version_type === 'full') {
      displayTitle = selectedVersion.title || product.title;
      const parsedBullets = safeJsonParse(selectedVersion.bullets);
      displayBullets = Array.isArray(parsedBullets) ? parsedBullets : displayBullets;
      displayDescription = selectedVersion.description || product.description;
      const parsedKeywords = safeJsonParse(selectedVersion.keywords);
      displayKeywords = parsedKeywords;
    } else {
      if (selectedVersion.version_type === 'title') {
        displayTitle = selectedVersion.title || product.title;
      }
      if (selectedVersion.version_type === 'bullets') {
        const parsedBullets = safeJsonParse(selectedVersion.bullets);
        displayBullets = Array.isArray(parsedBullets) ? parsedBullets : displayBullets;
      }
      if (selectedVersion.version_type === 'description') {
        displayDescription = selectedVersion.description || product.description;
      }
      
      const latestFullVersion = [...versions].reverse().find(v => v.version_type === 'full');
      if (latestFullVersion) {
        if (selectedVersion.version_type !== 'title') {
          displayTitle = latestFullVersion.title || product.title;
        }
        if (selectedVersion.version_type !== 'bullets') {
          const parsedBullets = safeJsonParse(latestFullVersion.bullets);
          displayBullets = Array.isArray(parsedBullets) ? parsedBullets : displayBullets;
        }
        if (selectedVersion.version_type !== 'description') {
          displayDescription = latestFullVersion.description || product.description;
        }
        displayKeywords = safeJsonParse(latestFullVersion.keywords);
      }
    }
  } else if (versions.length > 0) {
    const latestFullVersion = [...versions].reverse().find(v => v.version_type === 'full');
    if (latestFullVersion) {
      displayTitle = latestFullVersion.title || product.title;
      const parsedBullets = safeJsonParse(latestFullVersion.bullets);
      displayBullets = Array.isArray(parsedBullets) ? parsedBullets : displayBullets;
      displayDescription = latestFullVersion.description || product.description;
      displayKeywords = safeJsonParse(latestFullVersion.keywords);
    } else {
      const firstVersion = versions[0];
      if (firstVersion && firstVersion.version_type === 'scraped') {
        displayTitle = firstVersion.title || product.title;
        const parsedBullets = safeJsonParse(firstVersion.bullets);
        displayBullets = Array.isArray(parsedBullets) ? parsedBullets : displayBullets;
        displayDescription = firstVersion.description || product.description;
        displayKeywords = null;
      }
    }
  }

  return (
    <div className="product-detail-container">
      {showDeleteModal && (
        <div className="modal-overlay" onClick={handleDeleteCancel}>
          <div className="modal-content delete-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete Product</h2>
              <button onClick={handleDeleteCancel} className="modal-close">
                <span className="close-icon">×</span>
              </button>
            </div>
            <div className="modal-body">
              <p>Are you sure you want to delete this product? This action cannot be undone.</p>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                onClick={handleDeleteCancel}
                className="modal-cancel-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="delete-confirm-btn"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showRegenModal && (
        <div className="modal-overlay" onClick={() => setShowRegenModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Regenerate Product</h2>
              <button onClick={() => setShowRegenModal(false)} className="modal-close">
                <span className="close-icon">×</span>
              </button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label htmlFor="regen-model">AI Model</label>
                <select
                  id="regen-model"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  disabled={regenerating}
                  className="model-select"
                >
                  <option value="gpt-4o">GPT-4o (OpenAI)</option>
                  <option value="gpt-5-2025-08-07">GPT-5 (OpenAI)</option>
                  <option value="claude-sonnet-4-20250514">Claude Sonnet 4 (Anthropic)</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="custom-guidelines">Custom Guidelines (Optional)</label>
                <textarea
                  id="custom-guidelines"
                  value={customGuidelines}
                  onChange={(e) => setCustomGuidelines(e.target.value)}
                  placeholder="Enter any additional guidelines or requirements for optimization..."
                  disabled={regenerating}
                  rows={4}
                  className="guidelines-textarea"
                />
                <small className="help-text">
                  Add any specific instructions or requirements for the AI optimization
                </small>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => {
                    setShowRegenModal(false);
      fetchDefaultModel();
                    setCustomGuidelines('');
                  }}
                  disabled={regenerating}
                  className="modal-cancel-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRegenerateFull}
                  disabled={regenerating}
                  className="submit-add-btn"
                >
                  {regenerating ? 'Regenerating...' : 'Regenerate Product'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSectionModal && (
        <div className="modal-overlay" onClick={() => {
          setShowSectionModal(false);
          setRegeneratingSection(null);
          setCustomGuidelines('');
        }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Regenerate {regeneratingSection === 'title' ? 'Title' : regeneratingSection === 'bullets' ? 'Bullet Points' : 'Description'}</h2>
              <button onClick={() => {
                setShowSectionModal(false);
                setRegeneratingSection(null);
                setCustomGuidelines('');
              }} className="modal-close">
                <span className="close-icon">×</span>
              </button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label htmlFor="section-model">AI Model</label>
                <select
                  id="section-model"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  disabled={regenerating}
                  className="model-select"
                >
                  <option value="gpt-4o">GPT-4o (OpenAI)</option>
                  <option value="gpt-5-2025-08-07">GPT-5 (OpenAI)</option>
                  <option value="claude-sonnet-4-20250514">Claude Sonnet 4 (Anthropic)</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="section-guidelines">Custom Guidelines (Optional)</label>
                <textarea
                  id="section-guidelines"
                  value={customGuidelines}
                  onChange={(e) => setCustomGuidelines(e.target.value)}
                  placeholder="Enter any additional guidelines for this section..."
                  disabled={regenerating}
                  rows={4}
                  className="guidelines-textarea"
                />
                <small className="help-text">
                  Add specific instructions for optimizing this section
                </small>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => {
                    setShowSectionModal(false);
                    setRegeneratingSection(null);
                    setCustomGuidelines('');
                  }}
                  disabled={regenerating}
                  className="modal-cancel-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const section = regeneratingSection;
                    if (section && ['title', 'bullets', 'description'].includes(section)) {
                      handleRegenerateSection(section);
                    } else {
                      console.error('Invalid section:', section);
                      setError('Please select a section to regenerate');
                    }
                  }}
                  disabled={regenerating || !regeneratingSection || !['title', 'bullets', 'description'].includes(regeneratingSection)}
                  className="submit-add-btn"
                  style={{ pointerEvents: regenerating || !regeneratingSection ? 'none' : 'auto' }}
                >
                  {regenerating ? 'Regenerating...' : `Regenerate ${regeneratingSection === 'title' ? 'Title' : regeneratingSection === 'bullets' ? 'Bullets' : 'Description'}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="product-detail-header">
        <button onClick={() => navigate('/products')} className="back-button">
          Back to Products
        </button>
        <div className="header-right">
          <button onClick={() => setShowRegenModal(true)} className="regenerate-btn">
            Regenerate Product
          </button>
          <button 
            onClick={() => navigate(`/product/${id}/compare`)}
            className="compare-versions-btn"
          >
            Compare
          </button>
          <div className="version-selector">
            <label htmlFor="version-select">Version:</label>
            <select
              id="version-select"
              value={selectedVersionId ? String(selectedVersionId) : ''}
              onChange={(e) => {
                const value = e.target.value;
                if (value && value.startsWith('scraped-')) {
                  setSelectedVersionId(value);
                } else {
                  setSelectedVersionId(value ? parseInt(value) : null);
                }
              }}
              className="version-select"
            >
              {versions.length === 0 && (
                <option value="">No versions available</option>
              )}
              {versions.map((version, index) => {
                const versionName = getVersionName(version, index);
                const timestamp = formatTimestamp(version.created_at);
                return (
                  <option key={version.id} value={version.id} title={version.description_text || ''}>
                    {versionName} - {timestamp}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      <div className="product-detail-content">
        <div className="product-detail-main">
          <div className="product-image-large">
            {product.image_url ? (
              <img src={product.image_url} alt={displayTitle} />
            ) : (
              <div className="no-image-large">No Image Available</div>
            )}
          </div>

          <div className="product-detail-info">
            <div 
              className="section-wrapper title-section"
              onMouseEnter={() => handleSectionHover('title')}
              onMouseLeave={handleSectionLeave}
            >
              <h1 className="product-title-large">{displayTitle || 'No Title'}</h1>
              {regeneratingSection === 'title' && (
                <button
                  className="ai-regenerate-btn"
                  onClick={() => handleSectionClick('title')}
                  title="Regenerate title with AI"
                >
                  AI
                </button>
              )}
            </div>
            
            <div className="product-price-large">{product.price || 'Price not available'}</div>
            
            {displayKeywords && (
              <div className="keywords-section">
                <h3>Keywords</h3>
                <div className="keywords-list">
                  {displayKeywords.split(',').map((keyword, index) => (
                    <span key={index} className="keyword-tag">
                      {keyword.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="product-specs">
              <h2>Product Details</h2>
              <table className="specs-table">
                <tbody>
                  {product.brand && (
                    <tr>
                      <td className="spec-label">Brand</td>
                      <td className="spec-value">{product.brand}</td>
                    </tr>
                  )}
                  {product.color && (
                    <tr>
                      <td className="spec-label">Color</td>
                      <td className="spec-value">{product.color}</td>
                    </tr>
                  )}
                  {product.material && (
                    <tr>
                      <td className="spec-label">Material</td>
                      <td className="spec-value">{product.material}</td>
                    </tr>
                  )}
                  {product.dimensions && (
                    <tr>
                      <td className="spec-label">Dimensions</td>
                      <td className="spec-value">{product.dimensions}</td>
                    </tr>
                  )}
                  {product.size && (
                    <tr>
                      <td className="spec-label">Size</td>
                      <td className="spec-value">{product.size}</td>
                    </tr>
                  )}
                  {product.back_style && (
                    <tr>
                      <td className="spec-label">Back Style</td>
                      <td className="spec-value">{product.back_style}</td>
                    </tr>
                  )}
                  {product.special_feature && (
                    <tr>
                      <td className="spec-label">Special Feature</td>
                      <td className="spec-value">{product.special_feature}</td>
                    </tr>
                  )}
                  {product.item_weight && (
                    <tr>
                      <td className="spec-label">Item Weight</td>
                      <td className="spec-value">{product.item_weight}</td>
                    </tr>
                  )}
                  {product.frame_material && (
                    <tr>
                      <td className="spec-label">Frame Material</td>
                      <td className="spec-value">{product.frame_material}</td>
                    </tr>
                  )}
                  {product.max_weight && (
                    <tr>
                      <td className="spec-label">Max Weight</td>
                      <td className="spec-value">{product.max_weight}</td>
                    </tr>
                  )}
                  {product.style && (
                    <tr>
                      <td className="spec-label">Style</td>
                      <td className="spec-value">{product.style}</td>
                    </tr>
                  )}
                  <tr>
                    <td className="spec-label">ASIN</td>
                    <td className="spec-value">{product.asin}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {displayBullets.length > 0 && (
              <div 
                className="section-wrapper bullets-section"
                onMouseEnter={() => handleSectionHover('bullets')}
                onMouseLeave={handleSectionLeave}
              >
                <div className="section-header">
                  <h2>About this item</h2>
                  <button
                    className="ai-regenerate-btn"
                    onClick={() => handleSectionClick('bullets')}
                    title="Regenerate bullet points with AI"
                  >
                    AI
                  </button>
                </div>
                <ul className="features-list">
                  {displayBullets.map((bullet, index) => (
                    <li key={index}>{bullet}</li>
                  ))}
                </ul>
              </div>
            )}

            {displayDescription && (
              <div 
                className="section-wrapper description-section"
                onMouseEnter={() => handleSectionHover('description')}
                onMouseLeave={handleSectionLeave}
              >
                <div className="section-header">
                  <h2>Product Description</h2>
                  <button
                    className="ai-regenerate-btn"
                    onClick={() => handleSectionClick('description')}
                    title="Regenerate description with AI"
                  >
                    AI
                  </button>
                </div>
                <div className="description-text">
                  {displayDescription.split('\n').map((paragraph, index) => (
                    paragraph.trim() && <p key={index}>{paragraph.trim()}</p>
                  ))}
                </div>
              </div>
            )}

            <div className="product-actions">
              <a
                href={`https://www.amazon.in/dp/${product.asin}`}
                target="_blank"
                rel="noopener noreferrer"
                className="amazon-link"
              >
                View on Amazon
              </a>
              <button onClick={handleDeleteClick} className="delete-btn">
                Delete Product
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
