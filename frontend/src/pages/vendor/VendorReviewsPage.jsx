import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Star, MessageSquare, Send } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const VendorReviewsPage = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedReview, setSelectedReview] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const fetchReviews = async () => {
    try {
      const resRest = await api.get('/restaurants/vendor/me');
      if (resRest.data?.success && resRest.data.restaurant) {
        const resRev = await api.get(`/reviews/restaurant/${resRest.data.restaurant._id}`);
        if (resRev.data?.success) {
          setReviews(resRev.data.reviews || []);
        }
      }
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    setSubmittingReply(true);
    try {
      const res = await api.post(`/reviews/${selectedReview._id}/reply`, {
        comment: replyText.trim()
      });
      if (res.data?.success) {
        showToast('Reply published to customer!', 'success');
        setSelectedReview(null);
        setReplyText('');
        fetchReviews();
      }
    } catch {
      showToast('Failed to post reply', 'error');
    } finally {
      setSubmittingReply(false);
    }
  };

  return (
    <div className="zsubpage zsub-fade-enter zvendor-page">
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/vendor/dashboard')}
          aria-label="Back"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">
          Customer <span className="zprof-title-accent">Reviews</span>
        </h1>
        <span className="zsubpage-count-pill">{reviews.length}</span>
      </div>

      <div className="container zsubpage-container home-stagger-grid">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} height="120px" borderRadius="18px" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="zsub-empty-card">
            <div className="zsub-empty-card__icon">
              <Star size={28} />
            </div>
            <h3 className="zsub-empty-card__title">No customer reviews yet</h3>
            <p className="zsub-empty-card__desc">
              Customer reviews and dish ratings will appear here once guests review your stall.
            </p>
          </div>
        ) : (
          <div className="zvendor-orders-list">
            {reviews.map((rev) => (
              <div key={rev._id} className="zvendor-section-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="zvendor-rev-avatar">
                      {(rev.customerName?.[0] || 'C').toUpperCase()}
                    </span>
                    <div>
                      <strong style={{ display: 'block', fontSize: '14px', color: '#1C1C1C' }}>
                        {rev.customerName}
                      </strong>
                      <span style={{ fontSize: '11px', color: '#5C625E' }}>
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <span className="zvendor-rev-score">
                    <Star size={13} fill="#FFFFFF" /> {rev.rating} / 5
                  </span>
                </div>

                <p style={{ margin: 0, fontSize: '13px', color: '#1C1C1C', lineHeight: 1.5 }}>
                  &quot;{rev.comment}&quot;
                </p>

                {rev.vendorReply?.comment ? (
                  <div className="zvendor-reply-box">
                    <strong>Your Reply:</strong>
                    <span>{rev.vendorReply.comment}</span>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={MessageSquare}
                    onClick={() => {
                      setSelectedReview(rev);
                      setReplyText('');
                    }}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    Reply to Customer
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={!!selectedReview}
        onClose={() => setSelectedReview(null)}
        title={`Reply to ${selectedReview?.customerName}`}
      >
        <form onSubmit={handleSendReply} className="zprof-modal-form">
          <p className="zprof-modal-muted" style={{ fontStyle: 'italic' }}>
            &quot;{selectedReview?.comment}&quot;
          </p>
          <div className="qb-field">
            <label className="qb-field__label">Your Response</label>
            <textarea
              rows={4}
              required
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Shukriya! Aapka feedback hamare liye bahut zaroori hai..."
              className="zcheckout-custom-textarea"
            />
          </div>

          <Button variant="primary" type="submit" fullWidth loading={submittingReply} icon={Send}>
            Post Reply
          </Button>
        </form>
      </Modal>
    </div>
  );
};

export default VendorReviewsPage;
