import React, { useState, useEffect } from 'react';
import { Star, CheckCircle, MessageSquare } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import { useToast } from '../../context/ToastContext';

const AdminReviewsComplaints = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('feedbacks'); // 'feedbacks' | 'reviews'
  const [feedbacks, setFeedbacks] = useState([]);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    api
      .get('/admin/feedbacks')
      .then((res) => {
        if (res.data?.success) setFeedbacks(res.data.feedbacks || []);
      })
      .catch(() => {});

    api
      .get('/reviews/admin/all')
      .then((res) => {
        if (res.data?.success) setReviews(res.data.reviews || []);
      })
      .catch(() => {});
  }, []);

  const handleMarkReviewed = async (id) => {
    try {
      const res = await api.patch(`/admin/feedbacks/${id}`, { status: 'reviewed' });
      if (res.data?.success) {
        setFeedbacks((prev) =>
          prev.map((f) => (f._id === id ? { ...f, status: 'reviewed' } : f))
        );
        showToast('Marked as reviewed!', 'success');
      }
    } catch {
      showToast('Failed to update feedback', 'error');
    }
  };

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Customer Feedbacks &amp; Stall Reviews</h1>
          <p>Users dwara bheji gayi app feedbacks aur har vendor ke public reviews dekhein.</p>
        </div>

        <div className="zsubpage-tabs">
          <button
            type="button"
            onClick={() => setActiveTab('feedbacks')}
            className={`zsubpage-tab ${activeTab === 'feedbacks' ? 'zsubpage-tab--active' : ''}`}
          >
            App Feedbacks ({feedbacks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`zsubpage-tab ${activeTab === 'reviews' ? 'zsubpage-tab--active' : ''}`}
          >
            Vendor Reviews ({reviews.length})
          </button>
        </div>
      </div>

      {activeTab === 'feedbacks' ? (
        feedbacks.length === 0 ? (
          <div className="zadmin-panel zadmin-empty-cell">No customer feedbacks submitted yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {feedbacks.map((f) => (
              <div key={f._id} className="zadmin-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <strong>{f.userName || 'Customer'}</strong>
                      <Badge variant={f.status === 'reviewed' ? 'success' : 'warning'}>
                        {f.status}
                      </Badge>
                      <span className="zvendor-rev-score">
                        <Star size={12} fill="#FFFFFF" /> {f.rating}/5
                      </span>
                    </div>
                    <small className="zadmin-muted-sub">
                      {f.topic} • {f.userEmail} • {new Date(f.createdAt).toLocaleString()}
                    </small>
                  </div>

                  {f.status !== 'reviewed' && (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={CheckCircle}
                      onClick={() => handleMarkReviewed(f._id)}
                    >
                      Mark Reviewed
                    </Button>
                  )}
                </div>

                <p style={{ margin: 0, fontSize: '14px', color: '#1C1C1C' }}>
                  &quot;{f.message}&quot;
                </p>
              </div>
            ))}
          </div>
        )
      ) : reviews.length === 0 ? (
        <div className="zadmin-panel zadmin-empty-cell">No vendor reviews yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {reviews.map((r) => (
            <div key={r._id} className="zadmin-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{r.customerName}</strong>
                  <small className="zadmin-muted-sub">
                    For: {r.restaurantId?.name || 'Local Stall'} •{' '}
                    {new Date(r.createdAt).toLocaleDateString()}
                  </small>
                </div>
                <span className="zvendor-rev-score">
                  <Star size={12} fill="#FFFFFF" /> {r.rating}/5
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '14px', color: '#1C1C1C' }}>
                &quot;{r.comment}&quot;
              </p>
              {r.vendorReply?.comment && (
                <div className="zvendor-reply-box">
                  <strong>
                    <MessageSquare size={11} /> Vendor Reply
                  </strong>
                  <span>{r.vendorReply.comment}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminReviewsComplaints;
