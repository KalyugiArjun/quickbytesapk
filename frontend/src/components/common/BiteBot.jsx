import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Bot, ShoppingBag, Star } from 'lucide-react';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

const QUICK_PROMPTS = [
  'Best Pizzas',
  'Royal Biryani',
  'Sweet Desserts',
  'Masala Dosa',
  'Fast Delivery',
  'Active Coupons'
];

const BiteBot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [liveDishes, setLiveDishes] = useState([]);
  const [liveCoupons, setLiveCoupons] = useState([]);
  const { addToCart, itemCount } = useCart();
  const { showToast } = useToast();

  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: "Hi, I'm BiteBot, your QuickBite food assistant. Tell me what you're craving or pick a quick topic below.",
      time: 'Just now'
    }
  ]);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    if (liveDishes.length === 0) {
      api.get('/menu')
        .then((res) => {
          if (res.data?.success) {
            setLiveDishes(
              (res.data.items || []).map((item) => {
                const restObj = item.restaurantId && typeof item.restaurantId === 'object' ? item.restaurantId : null;
                return {
                  ...item,
                  restaurantId: restObj ? restObj._id : item.restaurantId,
                  restaurantName: restObj?.name || 'QuickBite Kitchen'
                };
              })
            );
          }
        })
        .catch(() => {});
    }
    if (liveCoupons.length === 0) {
      api.get('/coupons')
        .then((res) => {
          if (res.data?.success) setLiveCoupons(res.data.coupons || []);
        })
        .catch(() => {});
    }
  }, [isOpen, liveDishes.length, liveCoupons.length]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isTyping]);

  const handleSendMessage = (textToSend) => {
    const query = textToSend || input;
    if (!query.trim()) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setIsTyping(true);

    setTimeout(() => {
      processBotResponse(query.toLowerCase());
      setIsTyping(false);
    }, 350);
  };

  const processBotResponse = (lowerQuery) => {
    let replyText = '';
    let suggestedDishes = [];

    const matchDishes = (keyword) =>
      liveDishes.filter((d) =>
        `${d.name} ${d.categoryName} ${d.description}`.toLowerCase().includes(keyword)
      );

    if (lowerQuery.includes('pizza')) {
      replyText = 'Freshly baked pizzas from our live menu:';
      suggestedDishes = matchDishes('pizza');
    } else if (lowerQuery.includes('biryani')) {
      replyText = 'Slow-cooked dum biryanis available right now:';
      suggestedDishes = matchDishes('biryani');
    } else if (lowerQuery.includes('dosa') || lowerQuery.includes('south')) {
      replyText = 'South Indian favourites on the menu:';
      suggestedDishes = matchDishes('dosa');
    } else if (lowerQuery.includes('dessert') || lowerQuery.includes('sweet') || lowerQuery.includes('cake')) {
      replyText = 'Top-rated desserts to finish your meal:';
      suggestedDishes = matchDishes('dessert');
    } else if (lowerQuery.includes('fast') || lowerQuery.includes('quick')) {
      replyText = 'Quick-prep dishes ready for fast dispatch:';
      suggestedDishes = liveDishes.filter((d) => (d.preparationTime || 20) <= 18).slice(0, 3);
    } else if (lowerQuery.includes('coupon') || lowerQuery.includes('deal') || lowerQuery.includes('offer')) {
      if (liveCoupons.length > 0) {
        const lines = liveCoupons.map(
          (c) => `• ${c.code}: ${c.discountType === 'percentage' ? `${c.discountValue}% OFF (up to ₹${c.maxDiscount})` : `Flat ₹${c.discountValue} OFF`}`
        );
        replyText = `Active offers from our server:\n\n${lines.join('\n')}`;
      } else {
        replyText = 'No active coupons available right now.';
      }
    } else if (lowerQuery.includes('hi') || lowerQuery.includes('hello') || lowerQuery.includes('hey')) {
      replyText = 'Hello. Ask me for pizza, biryani, dosa, desserts, or active coupons.';
    } else {
      suggestedDishes = matchDishes(lowerQuery).slice(0, 3);
      if (suggestedDishes.length === 0) suggestedDishes = liveDishes.slice(0, 3);
      replyText = `Top picks matching "${lowerQuery}":`;
    }

    const botMsg = {
      id: Date.now() + 1,
      sender: 'bot',
      text: replyText,
      dishes: suggestedDishes.slice(0, 4),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, botMsg]);
  };

  const handleAddDishFromBot = (dish) => {
    addToCart(dish, { _id: dish.restaurantId, name: dish.restaurantName || 'QuickBite Kitchen' });
    showToast(`Added ${dish.name} to cart`, 'success');
  };

  return (
    <>
      <button
        id="quickbite-chatbot-btn"
        type="button"
        className={`qb-bot-trigger ${itemCount > 0 ? 'qb-bot-trigger--above-cart' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open food assistant"
      >
        {isOpen ? <X size={22} /> : <Bot size={22} />}
      </button>

      {isOpen && (
        <div className="qb-bot-window animate-slide-up">
          <div className="qb-bot-header">
            <div className="qb-bot-header__left">
              <div className="qb-bot-header__avatar">
                <Bot size={18} />
              </div>
              <div>
                <div className="qb-bot-header__title">
                  <span>BiteBot</span>
                  <span className="qb-bot-header__status">Online</span>
                </div>
                <div className="qb-bot-header__sub">QuickBite Assistant</div>
              </div>
            </div>

            <button
              type="button"
              className="qb-bot-header__close"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
            >
              <X size={16} />
            </button>
          </div>

          <div className="qb-bot-messages">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`qb-bot-msg ${m.sender === 'user' ? 'qb-bot-msg--user' : 'qb-bot-msg--bot'}`}
              >
                <div className="qb-bot-bubble">{m.text}</div>

                {m.dishes && m.dishes.length > 0 && (
                  <div className="qb-bot-dishes">
                    {m.dishes.map((dish) => (
                      <div key={dish._id} className="qb-bot-dish">
                        <img src={dish.image} alt={dish.name} />
                        <div className="qb-bot-dish__info">
                          <div className="qb-bot-dish__name">{dish.name}</div>
                          <div className="qb-bot-dish__meta">
                            <span className="qb-bot-dish__price">₹{dish.discountPrice || dish.price}</span>
                            <span className="qb-bot-dish__rating">
                              <Star size={11} /> {dish.rating || 4.8}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleAddDishFromBot(dish)}
                        >
                          <ShoppingBag size={12} />
                          <span>Add</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <span className="qb-bot-time">{m.time}</span>
              </div>
            ))}

            {isTyping && <div className="qb-bot-typing">Finding dishes...</div>}
            <div ref={messagesEndRef} />
          </div>

          <div className="qb-bot-prompts">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="qb-bot-prompt-chip"
                onClick={() => handleSendMessage(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            className="qb-bot-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
          >
            <input
              type="text"
              className="qb-bot-input"
              placeholder="Ask for pizza, biryani, offers"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="qb-bot-send" aria-label="Send">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
};

export default BiteBot;
