import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Compare.css';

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

const Compare = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [leftVersionId, setLeftVersionId] = useState(null);
  const [rightVersionId, setRightVersionId] = useState(null);

  useEffect(() => {
    fetchProduct();
    fetchVersions();
  }, [id]);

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

  const fetchVersions = async () => {
    try {
      const response = await axios.get(`${API_URL}/products/${id}/versions`);
      setVersions(response.data);
      if (response.data.length > 0) {
        const initialVersion = response.data.find(v => v.is_initial === 1) 
          || response.data.find(v => v.version_type === 'full')
          || response.data[response.data.length - 1];
        const scrapedVersion = response.data.find(v => v.version_type === 'scraped') || response.data[0];
        
        setLeftVersionId(initialVersion ? initialVersion.id : null);
        setRightVersionId(scrapedVersion ? scrapedVersion.id : null);
      }
    } catch (error) {
      console.error('Error fetching versions:', error);
      setVersions([]);
    }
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

  const getVersionData = (versionId) => {
    if (!product || !versions.length) {
      return {
        title: product?.title || '',
        bullets: product?.features ? safeJsonParse(product.features) : [],
        description: product?.description || '',
        keywords: null
      };
    }

    const selectedVersion = versions.find(v => {
      if (typeof versionId === 'string' && versionId.startsWith('scraped-')) {
        return v.id === versionId || (v.version_type === 'scraped' && !v.id);
      }
      return v.id === versionId;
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

    return {
      title: displayTitle,
      bullets: displayBullets,
      description: displayDescription,
      keywords: displayKeywords
    };
  };

  if (loading) {
    return (
      <div className="compare-container">
        <div className="loading">Loading product details...</div>
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className="compare-container">
        <div className="error-message">{error || 'Product not found'}</div>
        <button onClick={() => navigate('/products')} className="back-button">
          Back to Products
        </button>
      </div>
    );
  }

  if (!product) return null;

  const leftData = getVersionData(leftVersionId);
  const rightData = getVersionData(rightVersionId);

  const getLeftVersionName = () => {
    if (!leftVersionId || !versions.length) return 'Version 1';
    const version = versions.find(v => v.id === leftVersionId);
    if (version) {
      const index = versions.findIndex(v => v.id === leftVersionId);
      return getVersionName(version, index);
    }
    return 'Version 1';
  };

  const getRightVersionName = () => {
    if (!rightVersionId || !versions.length) return 'Version 2';
    const version = versions.find(v => v.id === rightVersionId);
    if (version) {
      const index = versions.findIndex(v => v.id === rightVersionId);
      return getVersionName(version, index);
    }
    return 'Version 2';
  };

  return (
    <div className="compare-container">
      <div className="compare-header">
        <div className="header-left">
          <button onClick={() => navigate('/products')} className="back-button">
            Back to Products
          </button>
          <button onClick={() => navigate(`/product/${id}`)} className="back-button">
            Back to Product
          </button>
        </div>
      </div>

      <div className="compare-version-selectors">
        <div className="version-selector-wrapper">
          <label htmlFor="left-version">Select Version:</label>
          <select
            id="left-version"
            value={leftVersionId ? String(leftVersionId) : ''}
            onChange={(e) => {
              const value = e.target.value;
              if (value && value.startsWith('scraped-')) {
                setLeftVersionId(value);
              } else {
                setLeftVersionId(value ? parseInt(value) : null);
              }
            }}
            className="version-select-compare"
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

        <div className="version-selector-wrapper">
          <label htmlFor="right-version">Select Version:</label>
          <select
            id="right-version"
            value={rightVersionId ? String(rightVersionId) : ''}
            onChange={(e) => {
              const value = e.target.value;
              if (value && value.startsWith('scraped-')) {
                setRightVersionId(value);
              } else {
                setRightVersionId(value ? parseInt(value) : null);
              }
            }}
            className="version-select-compare"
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

      <div className="compare-images-section">
        <div className="compare-image-box">
          <div className="compare-image-wrapper">
            {product.image_url ? (
              <img src={product.image_url} alt={leftData.title} />
            ) : (
              <div className="no-image-compare">No Image Available</div>
            )}
          </div>
        </div>
        <div className="compare-image-box">
          <div className="compare-image-wrapper">
            {product.image_url ? (
              <img src={product.image_url} alt={rightData.title} />
            ) : (
              <div className="no-image-compare">No Image Available</div>
            )}
          </div>
        </div>
      </div>

      <div className="compare-section">
        <div className="compare-section-header">
          <h2>Title</h2>
        </div>
        <div className="compare-section-content">
          <div className="compare-item">
            <div className="compare-item-label">{getLeftVersionName()}</div>
            <div className="compare-item-content">
              <div className="compare-item-value">{leftData.title || 'No Title'}</div>
            </div>
          </div>
          <div className="compare-item">
            <div className="compare-item-label">{getRightVersionName()}</div>
            <div className="compare-item-content">
              <div className="compare-item-value">{rightData.title || 'No Title'}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="compare-section">
        <div className="compare-section-header">
          <h2>Bullet Points</h2>
        </div>
        <div className="compare-section-content">
          <div className="compare-item">
            <div className="compare-item-label">{getLeftVersionName()}</div>
            <div className="compare-item-content">
              <div className="compare-item-value">
                {leftData.bullets.length > 0 ? (
                  <ul className="compare-bullets-list">
                    {leftData.bullets.map((bullet, index) => (
                      <li key={index}>{bullet}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="no-content">No bullet points</span>
                )}
              </div>
            </div>
          </div>
          <div className="compare-item">
            <div className="compare-item-label">{getRightVersionName()}</div>
            <div className="compare-item-content">
              <div className="compare-item-value">
                {rightData.bullets.length > 0 ? (
                  <ul className="compare-bullets-list">
                    {rightData.bullets.map((bullet, index) => (
                      <li key={index}>{bullet}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="no-content">No bullet points</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="compare-section">
        <div className="compare-section-header">
          <h2>Description</h2>
        </div>
        <div className="compare-section-content">
          <div className="compare-item">
            <div className="compare-item-label">{getLeftVersionName()}</div>
            <div className="compare-item-content">
              <div className="compare-item-value">
                {leftData.description ? (
                  <div className="compare-description-text">
                    {leftData.description.split('\n').map((paragraph, index) => (
                      paragraph.trim() && <p key={index}>{paragraph.trim()}</p>
                    ))}
                  </div>
                ) : (
                  <span className="no-content">No description</span>
                )}
              </div>
            </div>
          </div>
          <div className="compare-item">
            <div className="compare-item-label">{getRightVersionName()}</div>
            <div className="compare-item-content">
              <div className="compare-item-value">
                {rightData.description ? (
                  <div className="compare-description-text">
                    {rightData.description.split('\n').map((paragraph, index) => (
                      paragraph.trim() && <p key={index}>{paragraph.trim()}</p>
                    ))}
                  </div>
                ) : (
                  <span className="no-content">No description</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {(leftData.keywords || rightData.keywords) && (
        <div className="compare-section">
          <div className="compare-section-header">
            <h2>Keywords</h2>
          </div>
          <div className="compare-section-content">
            <div className="compare-item">
              <div className="compare-item-label">{getLeftVersionName()}</div>
              <div className="compare-item-content">
                <div className="compare-item-value">
                  {leftData.keywords ? (
                    <div className="keywords-list">
                      {leftData.keywords.split(',').map((keyword, index) => (
                        <span key={index} className="keyword-tag">
                          {keyword.trim()}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="no-content">No keywords</span>
                  )}
                </div>
              </div>
            </div>
            <div className="compare-item">
              <div className="compare-item-label">{getRightVersionName()}</div>
              <div className="compare-item-content">
                <div className="compare-item-value">
                  {rightData.keywords ? (
                    <div className="keywords-list">
                      {rightData.keywords.split(',').map((keyword, index) => (
                        <span key={index} className="keyword-tag">
                          {keyword.trim()}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="no-content">No keywords</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Compare;
