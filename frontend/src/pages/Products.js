import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './Products.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8001/api';

const Products = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [asin, setAsin] = useState('');
  const [selectedModel, setSelectedModel] = useState('gpt-4o');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [deleteModal, setDeleteModal] = useState({ show: false, productId: null });
  const [progressStep, setProgressStep] = useState('');
  const [progressMessage, setProgressMessage] = useState('');

  useEffect(() => {
    fetchProducts();
    fetchDefaultModel();
  }, []);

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

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/products`);
      setProducts(response.data);
      setError('');
    } catch (error) {
      console.error('Error fetching products:', error);
      setError('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setAddError('');
    setProgressStep('');
    setProgressMessage('');

    if (!asin || asin.length !== 10) {
      setAddError('Please enter a valid 10-character ASIN');
      return;
    }

    setAdding(true);
    setProgressStep('starting');
    setProgressMessage('Starting...');

    try {
      const token = localStorage.getItem('token');
      const eventSource = new EventSource(`${API_URL}/products/add-stream?asin=${encodeURIComponent(asin)}&model=${encodeURIComponent(selectedModel)}&token=${encodeURIComponent(token)}`);

      eventSource.onmessage = (event) => {
        try {
          if (!event.data || event.data === 'undefined' || event.data.trim() === '') {
            return;
          }
          const data = JSON.parse(event.data);
          
          if (data.step) {
            setProgressStep(data.step);
            setProgressMessage(data.message);
          }
        } catch (parseError) {
          console.error('Error parsing SSE message:', parseError, event.data);
        }
      };

      eventSource.addEventListener('progress', (event) => {
        try {
          if (!event.data || event.data === 'undefined' || event.data.trim() === '') {
            return;
          }
          const data = JSON.parse(event.data);
          setProgressStep(data.step);
          setProgressMessage(data.message);
        } catch (parseError) {
          console.error('Error parsing SSE progress:', parseError, event.data);
        }
      });

      eventSource.addEventListener('complete', (event) => {
        try {
          if (event.data && event.data !== 'undefined' && event.data.trim() !== '') {
            const data = JSON.parse(event.data);
            console.log('Product added:', data);
          }
        } catch (parseError) {
          console.error('Error parsing SSE complete:', parseError, event.data);
        }
        eventSource.close();
        setAdding(false);
        setProgressStep('completed');
        setProgressMessage('Completed!');
        setTimeout(() => {
          closeModal();
          fetchProducts();
        }, 1000);
      });

      eventSource.addEventListener('error', (event) => {
        try {
          if (event.data && event.data !== 'undefined' && event.data.trim() !== '') {
            const data = JSON.parse(event.data);
            setAddError(data.error || 'Failed to add product. Please check the ASIN and try again.');
          } else {
            setAddError('Failed to add product. Please check the ASIN and try again.');
          }
        } catch (parseError) {
          console.error('Error parsing SSE error:', parseError, event.data);
          setAddError('Failed to add product. Please check the ASIN and try again.');
        }
        eventSource.close();
        setAdding(false);
      });

      eventSource.onerror = (error) => {
        console.error('SSE error:', error);
        eventSource.close();
        
        fetch(`${API_URL}/products/add`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ asin, model: selectedModel })
        })
        .then(response => response.json())
        .then(data => {
          if (data.error) {
            setAddError(data.error);
          } else {
            closeModal();
            fetchProducts();
          }
        })
        .catch(err => {
          console.error('Error adding product:', err);
          setAddError('Failed to add product. Please check the ASIN and try again.');
        })
        .finally(() => {
          setAdding(false);
        });
      };
    } catch (error) {
      console.error('Error adding product:', error);
      setAddError(
        error.response?.data?.error ||
        'Failed to add product. Please check the ASIN and try again.'
      );
      setAdding(false);
    }
  };

  const handleDeleteClick = (productId) => {
    setDeleteModal({ show: true, productId });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal.productId) return;

    try {
      await axios.delete(`${API_URL}/products/${deleteModal.productId}`);
      setDeleteModal({ show: false, productId: null });
      fetchProducts();
    } catch (error) {
      console.error('Error deleting product:', error);
      setDeleteModal({ show: false, productId: null });
    }
  };

  const handleDeleteCancel = () => {
    setDeleteModal({ show: false, productId: null });
  };

  const closeModal = () => {
    setShowAddForm(false);
    setAsin('');
    fetchDefaultModel();
    setAddError('');
    setProgressStep('');
    setProgressMessage('');
  };

  if (loading) {
    return (
      <div className="products-container">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading products...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="products-container">
      <div className="products-intro">
        <div className="intro-header">
          <h2>Amazon Product Listing Optimizer</h2>
          <p className="intro-subtitle">AI-Powered Optimization for Maximum Conversions</p>
        </div>
        <div className="intro-content">
          <p className="intro-description">
            Transform your Amazon product listings with intelligent AI optimization. Our platform uses advanced GPT-4o technology to create keyword-rich titles, compelling bullet points, and persuasive descriptions that drive sales and improve search rankings.
          </p>
          <div className="intro-features">
            <div className="intro-feature">
              <div className="feature-dot"></div>
              <div className="feature-content">
                <h3>Smart Title Optimization</h3>
                <p>Keyword-rich, readable titles optimized for Amazon SEO</p>
              </div>
            </div>
            <div className="intro-feature">
              <div className="feature-dot"></div>
              <div className="feature-content">
                <h3>Enhanced Bullet Points</h3>
                <p>Clear, concise, and conversion-focused product features</p>
              </div>
            </div>
            <div className="intro-feature">
              <div className="feature-dot"></div>
              <div className="feature-content">
                <h3>Persuasive Descriptions</h3>
                <p>Marketing-focused content that complies with Amazon guidelines</p>
              </div>
            </div>
            <div className="intro-feature">
              <div className="feature-dot"></div>
              <div className="feature-content">
                <h3>Keyword Suggestions</h3>
                <p>AI-generated relevant keywords for better discoverability</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="products-header">
        <div className="header-left">
          <h1>My Products</h1>
          <span className="product-count">{products.length} {products.length === 1 ? 'product' : 'products'}</span>
        </div>
        <div className="header-actions">
          <button
            onClick={() => setShowAddForm(true)}
            className="add-product-btn"
          >
            <span className="icon">+</span>
            Add Product
          </button>
        </div>
      </div>

      {showAddForm && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add Amazon Product</h2>
              <button onClick={closeModal} className="modal-close">
                <span className="close-icon">×</span>
              </button>
            </div>
            <form onSubmit={handleAddProduct} className="modal-form">
              <div className="form-group">
                <label htmlFor="asin">
                  Amazon ASIN
                </label>
                <input
                  type="text"
                  id="asin"
                  value={asin}
                  onChange={(e) => setAsin(e.target.value.toUpperCase())}
                  placeholder="Enter 10-character ASIN (e.g., B096ZRTF7D)"
                  maxLength={10}
                  required
                  disabled={adding}
                  className="asin-input"
                />
                <small className="help-text">
                  Find ASIN in Amazon URL: amazon.in/dp/[ASIN]
                </small>
              </div>

              <div className="form-group">
                <label htmlFor="model">
                  AI Model
                </label>
                <select
                  id="model"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  disabled={adding}
                  className="model-select"
                >
                  <option value="gpt-4o">GPT-4o (OpenAI)</option>
                  <option value="gpt-5-2025-08-07">GPT-5 (OpenAI)</option>
                  <option value="claude-sonnet-4-20250514">Claude Sonnet 4 (Anthropic)</option>
                </select>
                <small className="help-text">
                  Select the AI model to use for product optimization
                </small>
              </div>

              {progressStep && progressMessage && (
                <div className="progress-container">
                  <div className="progress-steps">
                    <div className={`progress-step ${['scraping', 'storing', 'optimizing', 'completed'].includes(progressStep) ? 'active' : ''} ${['storing', 'optimizing', 'completed'].includes(progressStep) ? 'completed' : ''}`}>
                      <div className="step-indicator"></div>
                      <span>Scraping from Amazon</span>
                    </div>
                    <div className={`progress-step ${['storing', 'optimizing', 'completed'].includes(progressStep) ? 'active' : ''} ${['optimizing', 'completed'].includes(progressStep) ? 'completed' : ''}`}>
                      <div className="step-indicator"></div>
                      <span>Storing to database</span>
                    </div>
                    <div className={`progress-step ${['optimizing', 'completed'].includes(progressStep) ? 'active' : ''} ${progressStep === 'completed' ? 'completed' : ''}`}>
                      <div className="step-indicator"></div>
                      <span>Optimizing using AI</span>
                    </div>
                    <div className={`progress-step ${progressStep === 'completed' ? 'active completed' : ''}`}>
                      <div className="step-indicator"></div>
                      <span>Completed</span>
                    </div>
                  </div>
                  <div className="progress-message">{progressMessage}</div>
                </div>
              )}

              {addError && <div className="error-message">{addError}</div>}

              <div className="modal-actions">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={adding}
                  className="modal-cancel-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="submit-add-btn"
                >
                  {adding ? (
                    <>
                      <span className="spinner-small"></span>
                      {progressMessage || 'Processing...'}
                    </>
                  ) : (
                    'Add Product'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {error && <div className="error-message global-error">{error}</div>}

      {deleteModal.show && (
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

      {products.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"></div>
          <h2>No products yet</h2>
          <p>Start by adding your first Amazon product</p>
          <button
            onClick={() => setShowAddForm(true)}
            className="empty-add-btn"
          >
            Add Your First Product
          </button>
        </div>
      ) : (
        <div className="products-grid">
          {products.map((product, index) => (
            <div
              key={product.id}
              className="product-card"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              {product.optimized_title && product.optimized_title.trim() && (
                <div className="ai-optimized-badge">
                  <span className="badge-text">AI Optimized</span>
                </div>
              )}
              <Link to={`/product/${product.id}`} className="card-link">
                <div className="product-image">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.title} />
                  ) : (
                    <div className="no-image">
                      <span>No Image</span>
                    </div>
                  )}
                  <div className="image-overlay">
                    <span className="view-text">View Details</span>
                  </div>
                </div>
                <div className="product-info">
                  <h3 className="product-title">
                    {product.optimized_title && product.optimized_title.trim() 
                      ? product.optimized_title 
                      : product.title || 'No Title'}
                  </h3>
                  <div className="product-price">{product.price || 'Price N/A'}</div>
                </div>
              </Link>
              <div className="product-actions">
                <Link to={`/product/${product.id}`} className="view-btn">
                  <span>View</span>
                </Link>
                <button
                  onClick={() => handleDeleteClick(product.id)}
                  className="delete-btn"
                  title="Delete product"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Products;
