import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    userName: {
      type: String,
      trim: true,
      default: 'Customer'
    },
    userEmail: {
      type: String,
      trim: true,
      default: ''
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    },
    topic: {
      type: String,
      trim: true,
      default: 'App Experience'
    },
    message: {
      type: String,
      required: [true, 'Feedback message is required'],
      trim: true,
      maxlength: [1200, 'Feedback message cannot exceed 1200 characters']
    },
    status: {
      type: String,
      enum: ['new', 'reviewed'],
      default: 'new'
    }
  },
  { timestamps: true }
);

const Feedback = mongoose.model('Feedback', feedbackSchema);
export default Feedback;
