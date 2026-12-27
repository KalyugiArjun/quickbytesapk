import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import Category from '../models/Category.js';
import MenuItem from '../models/MenuItem.js';
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import Coupon from '../models/Coupon.js';
import Notification from '../models/Notification.js';

dotenv.config();

export const seedData = async () => {
  try {
    console.log('[QuickBite Seeder] Clearing existing database collections...');
    await User.deleteMany();
    await Restaurant.deleteMany();
    await Category.deleteMany();
    await MenuItem.deleteMany();
    await Order.deleteMany();
    await Review.deleteMany();
    await Coupon.deleteMany();
    await Notification.deleteMany();

    console.log('[QuickBite Seeder] Creating Users...');
    // 1. Admin
    await User.create({
      name: 'Super Admin QuickBite',
      email: 'admin@gmail.com',
      password: '123456',
      phone: '+91 99000 11223',
      role: 'admin',
      avatar: '',
      walletBalance: 1500
    });

    // 2. Customer
    const customerUser = await User.create({
      name: 'Aarav Sharma',
      email: 'customer@quickbite.com',
      password: 'password123',
      phone: '+91 98765 43210',
      role: 'customer',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80',
      walletBalance: 850.0,
      addresses: [
        {
          label: 'Home',
          street: 'Flat 402, Lotus Residency, Gomti Nagar',
          city: 'Lucknow',
          state: 'Uttar Pradesh',
          zipCode: '226010',
          isDefault: true
        },
        {
          label: 'Work',
          street: 'Vibhuti Khand, Cyber Heights, Floor 4',
          city: 'Lucknow',
          state: 'Uttar Pradesh',
          zipCode: '226010',
          isDefault: false
        }
      ]
    });

    // 3. Street Food Vendors (Redi / Thela Owners)
    const vendor1 = await User.create({
      name: 'Raju Yadav',
      email: 'vendor1@quickbite.com',
      password: 'password123',
      phone: '+91 98200 44556',
      role: 'vendor',
      avatar: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=400&q=80'
    });

    const vendor2 = await User.create({
      name: 'Bittu Thapa',
      email: 'vendor2@quickbite.com',
      password: 'password123',
      phone: '+91 98200 77889',
      role: 'vendor',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80'
    });

    const vendor3 = await User.create({
      name: 'Ramesh Gupta',
      email: 'vendor3@quickbite.com',
      password: 'password123',
      phone: '+91 98200 99001',
      role: 'vendor',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80'
    });

    const vendor4 = await User.create({
      name: 'Pradeep Sharma',
      email: 'vendor4@quickbite.com',
      password: 'password123',
      phone: '+91 98200 55443',
      role: 'vendor',
      avatar: 'https://images.unsplash.com/photo-1583394293214-28ded15ee548?auto=format&fit=crop&w=400&q=80'
    });

    const vendor5 = await User.create({
      name: 'Kallu Mishr',
      email: 'vendor5@quickbite.com',
      password: 'password123',
      phone: '+91 98200 66778',
      role: 'vendor',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80'
    });

    console.log('[QuickBite Seeder] Creating Street Food Vendors...');
    const restaurant1 = await Restaurant.create({
      ownerId: vendor1._id,
      name: 'Raju Bhai Maggi & Chai Corner',
      tagline: 'Garam Masala Maggi, Cheese Tadka & Adrak Kulhad Chai',
      description: 'Subah se shaam tak garama-garam desi masala Maggi, butter bun maska aur adrak wali kulhad chai.',
      cuisineType: ['Maggi & Noodles', 'Chai & Lassi', 'Desi Snacks'],
      address: {
        street: 'Nukkad Stall 4, Patrakarpuram Chauraha',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        zipCode: '226010'
      },
      phone: '+91 98200 44556',
      email: 'raju@quickbite.com',
      bannerImage: '/vendors/vendor-1.jpg',
      logo: '/vendors/vendor-1.jpg',
      rating: 4.8,
      totalReviews: 240,
      isOpen: true,
      isApproved: true,
      deliveryFee: 15,
      minOrderValue: 49,
      deliveryTimeMinutes: 9,
      distanceKm: 0.5,
      isPureVeg: false,
      isFeatured: true
    });

    const restaurant2 = await Restaurant.create({
      ownerId: vendor2._id,
      name: 'Bittu Da Chinese & Momo Thela',
      tagline: 'Steamed Momos, Kurkure Momos & Desi Street Chowmein',
      description: 'Teekhi laal chutney ke saath steaming hot Darjeeling momos, desi chowmein aur chilli paneer.',
      cuisineType: ['Momos & Chinese', 'Maggi & Noodles'],
      address: {
        street: 'Main Market Gate, Bhootnath Road',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        zipCode: '226016'
      },
      phone: '+91 98200 77889',
      email: 'bittu@quickbite.com',
      bannerImage: '/vendors/vendor-2.jpg',
      logo: '/vendors/vendor-2.jpg',
      rating: 4.9,
      totalReviews: 315,
      isOpen: true,
      isApproved: true,
      deliveryFee: 15,
      minOrderValue: 59,
      deliveryTimeMinutes: 11,
      distanceKm: 0.8,
      isPureVeg: false,
      isFeatured: true
    });

    const restaurant3 = await Restaurant.create({
      ownerId: vendor3._id,
      name: 'Gupta Ji Fulki & Chaat Bhandar',
      tagline: 'Teekhi-Meethi Atta Fulki, Dahi Papdi & Garma Samosa',
      description: 'Asli street-style chatpati fulki (pani puri), aloo tikki chole chaat aur garama-garam pyaaz samosa.',
      cuisineType: ['Fulki & Chaat', 'Samosa & Kachori'],
      address: {
        street: '1090 Chauraha Food Lane, Gomti Nagar',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        zipCode: '226010'
      },
      phone: '+91 98200 99001',
      email: 'guptaji@quickbite.com',
      bannerImage: '/vendors/vendor-3.jpg',
      logo: '/vendors/vendor-3.jpg',
      rating: 4.9,
      totalReviews: 410,
      isOpen: true,
      isApproved: true,
      deliveryFee: 10,
      minOrderValue: 39,
      deliveryTimeMinutes: 8,
      distanceKm: 0.4,
      isPureVeg: true,
      isFeatured: true
    });

    const restaurant4 = await Restaurant.create({
      ownerId: vendor4._id,
      name: 'Sharma Ji Desi Burger & Rolls',
      tagline: 'Aloo Tikki Tawa Burger, Paneer Roll & Crispy Patties',
      description: 'Desi makkhan mein seka hua tawa aloo tikki burger, smoky paneer kathi roll aur masala aloo patties.',
      cuisineType: ['Desi Burger & Rolls', 'Samosa & Kachori'],
      address: {
        street: 'Near Polytechnic Crossing, Indira Nagar',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        zipCode: '226016'
      },
      phone: '+91 98200 55443',
      email: 'sharmaji@quickbite.com',
      bannerImage: '/vendors/vendor-4.jpg',
      logo: '/vendors/vendor-4.jpg',
      rating: 4.7,
      totalReviews: 185,
      isOpen: true,
      isApproved: true,
      deliveryFee: 15,
      minOrderValue: 49,
      deliveryTimeMinutes: 12,
      distanceKm: 1.0,
      isPureVeg: true,
      isFeatured: true
    });

    const restaurant5 = await Restaurant.create({
      ownerId: vendor5._id,
      name: 'Banarasi Lassi & Tawa Pulao',
      tagline: 'Malai Kulhad Lassi, Tawa Pulao & Hot Gulab Jamun',
      description: 'Gaadi malai wali kesar lassi, desi ghee tawa pulao aur garama-garam gulab jamun.',
      cuisineType: ['Chai & Lassi', 'Biryani & Pulao', 'Desi Sweets'],
      address: {
        street: 'Hazratganj Market Lane',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        zipCode: '226001'
      },
      phone: '+91 98200 66778',
      email: 'banarasi@quickbite.com',
      bannerImage: '/vendors/vendor-5.jpg',
      logo: '/vendors/vendor-5.jpg',
      rating: 4.8,
      totalReviews: 264,
      isOpen: true,
      isApproved: true,
      deliveryFee: 10,
      minOrderValue: 49,
      deliveryTimeMinutes: 10,
      distanceKm: 0.6,
      isPureVeg: true,
      isFeatured: false
    });

    console.log('[QuickBite Seeder] Creating Categories...');
    await Category.insertMany([
      {
        name: 'Maggi & Noodles',
        slug: 'maggi-noodles',
        image: 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=400&q=80',
        description: 'Masala Maggi, Cheese Tadka Maggi aur Desi Street Chowmein',
        displayOrder: 1
      },
      {
        name: 'Momos & Chinese',
        slug: 'momos-chinese',
        image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=400&q=80',
        description: 'Steamed Momos, Kurkure Momos aur Chilli Paneer',
        displayOrder: 2
      },
      {
        name: 'Fulki & Chaat',
        slug: 'fulki-chaat',
        image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80',
        description: 'Chatpati Fulki (Pani Puri), Dahi Papdi aur Aloo Tikki Chaat',
        displayOrder: 3
      },
      {
        name: 'Samosa & Kachori',
        slug: 'samosa-kachori',
        image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=400&q=80',
        description: 'Garma garam Pyaaz Samosa, Aloo Patties aur Poha Jalebi',
        displayOrder: 4
      },
      {
        name: 'Desi Burger & Rolls',
        slug: 'desi-burger-rolls',
        image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=400&q=80',
        description: 'Tawa Aloo Tikki Burger, Paneer Kathi Roll aur Peri-Peri Fries',
        displayOrder: 5
      },
      {
        name: 'Chai & Lassi',
        slug: 'chai-lassi',
        image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=400&q=80',
        description: 'Adrak Kulhad Chai, Malai Lassi aur Cold Coffee',
        displayOrder: 6
      },
      {
        name: 'Biryani & Pulao',
        slug: 'biryani-pulao',
        image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80',
        description: 'Desi Tawa Pulao, Veg Tehri aur Raita',
        displayOrder: 7
      },
      {
        name: 'Desi Sweets',
        slug: 'desi-sweets',
        image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=400&q=80',
        description: 'Hot Gulab Jamun, Rasmalai aur Jalebi',
        displayOrder: 8
      }
    ]);

    console.log('[QuickBite Seeder] Creating Menu Items...');
    await MenuItem.insertMany([
      // Vendor 1: Raju Bhai Maggi & Chai Corner
      {
        restaurantId: restaurant1._id,
        name: 'Masala Cheese Maggi',
        description: 'Desi masala Maggi loaded with melted Amul cheese, butter, sweet corn aur hari mirch tadka.',
        price: 69,
        discountPrice: 55,
        image: 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Maggi & Noodles',
        preparationTime: 10,
        rating: 4.9
      },
      {
        restaurantId: restaurant1._id,
        name: 'Tadka Butter Maggi',
        description: 'Classic redi-style onion tomato butter tadka Maggi with roasted jeera & extra masala.',
        price: 59,
        discountPrice: 45,
        image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        categoryName: 'Maggi & Noodles',
        preparationTime: 10,
        rating: 4.8
      },
      {
        restaurantId: restaurant1._id,
        name: 'Double Egg Bhurji Maggi',
        description: 'Hot masala Maggi tossed with spicy 2-egg bhurji, chopped coriander, and green chillies.',
        price: 79,
        discountPrice: null,
        image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=600&q=80',
        isVeg: false,
        isAvailable: true,
        categoryName: 'Maggi & Noodles',
        preparationTime: 12,
        rating: 4.7
      },
      {
        restaurantId: restaurant1._id,
        name: 'Special Adrak Kulhad Chai',
        description: 'Freshly brewed kadak chai with crushed ginger and cardamom served piping hot.',
        price: 25,
        discountPrice: null,
        image: 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Chai & Lassi',
        preparationTime: 6,
        rating: 4.9
      },

      // Vendor 2: Bittu Da Chinese & Momo Thela
      {
        restaurantId: restaurant2._id,
        name: 'Steamed Veg Momos (8 Pcs)',
        description: 'Soft hand-folded momos stuffed with crunchy patta gobhi, gajar & adrak, served with teekhi laal chutney.',
        price: 70,
        discountPrice: 59,
        image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Momos & Chinese',
        preparationTime: 12,
        rating: 4.9
      },
      {
        restaurantId: restaurant2._id,
        name: 'Kurkure Fried Chicken Momos (8 Pcs)',
        description: 'Crispy golden fried chicken momos served with spicy schezwan dip and mint mayo.',
        price: 110,
        discountPrice: 89,
        image: 'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=600&q=80',
        isVeg: false,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Momos & Chinese',
        preparationTime: 15,
        rating: 4.9
      },
      {
        restaurantId: restaurant2._id,
        name: 'Desi Street Chowmein (Full Plate)',
        description: 'High-flame tawa noodles tossed with cabbage, capsicum, soy sauce, vinegar and green chilli.',
        price: 80,
        discountPrice: 69,
        image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Maggi & Noodles',
        preparationTime: 14,
        rating: 4.8
      },
      {
        restaurantId: restaurant2._id,
        name: 'Crispy Chilli Paneer Dry',
        description: 'Fried paneer cubes tossed in spicy garlic-soy sauce with bell peppers and spring onions.',
        price: 130,
        discountPrice: 109,
        image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        categoryName: 'Momos & Chinese',
        preparationTime: 16,
        rating: 4.7
      },

      // Vendor 3: Gupta Ji Fulki & Chaat Bhandar
      {
        restaurantId: restaurant3._id,
        name: 'Crispy Atta Fulki / Pani Puri (8 Pcs)',
        description: 'Crunchy atta puris with spiced matar-aloo filling, teekha pudina pani aur meetha imli pani.',
        price: 40,
        discountPrice: 30,
        image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Fulki & Chaat',
        preparationTime: 8,
        rating: 4.9
      },
      {
        restaurantId: restaurant3._id,
        name: 'Dahi Papdi Chaat',
        description: 'Crispy papdis topped with chilled meetha dahi, boiled aloo, sev, pomegranate & chaat masala.',
        price: 60,
        discountPrice: null,
        image: 'https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Fulki & Chaat',
        preparationTime: 8,
        rating: 4.8
      },
      {
        restaurantId: restaurant3._id,
        name: 'Aloo Tikki Chole Chaat',
        description: 'Desi ghee crispy aloo tikki topped with hot matar chole, green chutney & imli chutney.',
        price: 65,
        discountPrice: 50,
        image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        categoryName: 'Fulki & Chaat',
        preparationTime: 10,
        rating: 4.9
      },
      {
        restaurantId: restaurant3._id,
        name: 'Garma Garam Pyaaz Samosa (2 Pcs)',
        description: 'Flaky crispy samosas stuffed with spiced aloo-matar masala, served with green & red chutney.',
        price: 35,
        discountPrice: null,
        image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Samosa & Kachori',
        preparationTime: 8,
        rating: 4.9
      },

      // Vendor 4: Sharma Ji Desi Burger & Rolls
      {
        restaurantId: restaurant4._id,
        name: 'Desi Tawa Aloo Tikki Burger',
        description: 'Butter-toasted bun with crispy aloo tikki, onion-tomato slices, cabbage and spicy green chutney.',
        price: 59,
        discountPrice: 49,
        image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Desi Burger & Rolls',
        preparationTime: 12,
        rating: 4.8
      },
      {
        restaurantId: restaurant4._id,
        name: 'Paneer Tandoori Kathi Roll',
        description: 'Flaky laccha paratha rolled with smoky tandoori paneer cubes, mint mayo and pickled onions.',
        price: 99,
        discountPrice: 79,
        image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Desi Burger & Rolls',
        preparationTime: 15,
        rating: 4.8
      },
      {
        restaurantId: restaurant4._id,
        name: 'Crispy Masala Aloo Patties',
        description: 'Puff pastry filled with chatpata spiced potato masala and served with tomato ketchup.',
        price: 35,
        discountPrice: null,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9452c58cd?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        categoryName: 'Samosa & Kachori',
        preparationTime: 6,
        rating: 4.6
      },
      {
        restaurantId: restaurant4._id,
        name: 'Peri-Peri Masala Fries',
        description: 'Hot crispy potato fries tossed in chatpata peri-peri masala.',
        price: 79,
        discountPrice: 65,
        image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        categoryName: 'Desi Burger & Rolls',
        preparationTime: 10,
        rating: 4.7
      },

      // Vendor 5: Banarasi Lassi & Tawa Pulao
      {
        restaurantId: restaurant5._id,
        name: 'Malai Kesar Kulhad Lassi',
        description: 'Thick creamy dahi lassi topped with fresh malai, kesar strands and roasted pista.',
        price: 70,
        discountPrice: 59,
        image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Chai & Lassi',
        preparationTime: 6,
        rating: 4.9
      },
      {
        restaurantId: restaurant5._id,
        name: 'Cold Coffee With Ice Cream',
        description: 'Chilled frothy street-style cold coffee topped with a scoop of vanilla ice cream.',
        price: 89,
        discountPrice: 75,
        image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        categoryName: 'Chai & Lassi',
        preparationTime: 8,
        rating: 4.8
      },
      {
        restaurantId: restaurant5._id,
        name: 'Desi Tawa Veg Pulao & Raita',
        description: 'Fragrant basmati rice tossed on hot tawa with paneer, matar, pav bhaji masala & boondi raita.',
        price: 99,
        discountPrice: 79,
        image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Biryani & Pulao',
        preparationTime: 14,
        rating: 4.8
      },
      {
        restaurantId: restaurant5._id,
        name: 'Hot Gulab Jamun (2 Pcs)',
        description: 'Soft khoya gulab jamuns soaked in warm cardamom-saffron sugar syrup.',
        price: 45,
        discountPrice: null,
        image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80',
        isVeg: true,
        isAvailable: true,
        isBestseller: true,
        categoryName: 'Desi Sweets',
        preparationTime: 5,
        rating: 4.9
      }
    ]);

    console.log('[QuickBite Seeder] Creating Coupons...');
    await Coupon.insertMany([
      {
        code: 'NUKKAD20',
        title: 'Flat ₹20 OFF on Street Snacks',
        description: 'Orders above ₹79 par turant ₹20 ki bachat.',
        discountType: 'flat',
        discountValue: 20,
        minOrderValue: 79,
        maxDiscount: 20,
        isActive: true
      },
      {
        code: 'MOJKARO',
        title: 'Khaao Pio Moj Karo Deal',
        description: 'Flat ₹40 OFF on orders above ₹149.',
        discountType: 'flat',
        discountValue: 40,
        minOrderValue: 149,
        maxDiscount: 40,
        isActive: true
      },
      {
        code: 'QUICKBITE50',
        title: '50% OFF up to ₹75',
        description: 'First street food order par 50% discount.',
        discountType: 'percentage',
        discountValue: 50,
        minOrderValue: 99,
        maxDiscount: 75,
        isActive: true
      }
    ]);

    console.log('[QuickBite Seeder] Creating Sample Interactive Orders...');
    // Order 1: Delivered
    await Order.create({
      orderNumber: 'QB-91823',
      customerId: customerUser._id,
      restaurantId: restaurant1._id,
      items: [
        {
          name: 'Masala Cheese Maggi',
          price: 55,
          quantity: 1,
          image: 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=600&q=80'
        },
        {
          name: 'Special Adrak Kulhad Chai',
          price: 25,
          quantity: 2,
          image: 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=600&q=80'
        }
      ],
      subtotal: 105,
      deliveryFee: 15,
      tax: 5,
      discount: 20,
      totalAmount: 105,
      appliedCoupon: { code: 'NUKKAD20', discount: 20 },
      deliveryAddress: {
        street: 'Flat 402, Lotus Residency, Gomti Nagar',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        zipCode: '226010',
        phone: '+91 98765 43210'
      },
      paymentMethod: 'WALLET',
      paymentStatus: 'paid',
      orderStatus: 'delivered',
      statusHistory: [
        { status: 'placed', timestamp: new Date(Date.now() - 3600000) },
        { status: 'confirmed', timestamp: new Date(Date.now() - 3200000) },
        { status: 'preparing', timestamp: new Date(Date.now() - 2500000) },
        { status: 'out_for_delivery', timestamp: new Date(Date.now() - 1500000) },
        { status: 'delivered', timestamp: new Date(Date.now() - 500000), comment: 'Delivered at gate' }
      ]
    });

    // Order 2: Out for Delivery
    await Order.create({
      orderNumber: 'QB-55412',
      customerId: customerUser._id,
      restaurantId: restaurant2._id,
      items: [
        {
          name: 'Steamed Veg Momos (8 Pcs)',
          price: 59,
          quantity: 1,
          image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=600&q=80'
        },
        {
          name: 'Desi Street Chowmein (Full Plate)',
          price: 69,
          quantity: 1,
          image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=600&q=80'
        }
      ],
      subtotal: 128,
      deliveryFee: 15,
      tax: 6,
      discount: 20,
      totalAmount: 129,
      appliedCoupon: { code: 'NUKKAD20', discount: 20 },
      deliveryAddress: {
        street: 'Flat 402, Lotus Residency, Gomti Nagar',
        city: 'Lucknow',
        state: 'Uttar Pradesh',
        zipCode: '226010',
        phone: '+91 98765 43210'
      },
      paymentMethod: 'UPI',
      paymentStatus: 'paid',
      orderStatus: 'out_for_delivery',
      driverInfo: {
        name: 'Sunil Verma',
        phone: '+91 98112 33445',
        vehicleNumber: 'UP-32-BW-7821'
      },
      statusHistory: [
        { status: 'placed', timestamp: new Date(Date.now() - 1800000) },
        { status: 'confirmed', timestamp: new Date(Date.now() - 1400000) },
        { status: 'preparing', timestamp: new Date(Date.now() - 900000) },
        { status: 'out_for_delivery', timestamp: new Date(Date.now() - 300000), comment: 'Delivery partner Sunil is on the way' }
      ]
    });

    console.log('[QuickBite Seeder] Creating Reviews...');
    await Review.create({
      customerId: customerUser._id,
      customerName: 'Aarav Sharma',
      restaurantId: restaurant1._id,
      rating: 5,
      comment: 'Raju Bhai ki Masala Cheese Maggi aur Adrak Kulhad Chai ekdum zabardast hai! 15 minute mein garam deliver hui.',
      vendorReply: {
        comment: 'Dhanyawad Aarav bhai! Agli baar butter tadka bhi try karna.',
        repliedAt: new Date()
      }
    });

    console.log('[QuickBite Seeder] Sample street-food vendor data seeded successfully!');
  } catch (error) {
    console.error(`[QuickBite Seeder Error]: ${error.message}`);
  }
};

// Auto-seed if database is freshly created on Render / Cloud
export const autoSeedIfEmpty = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('[QuickBite] Fresh database detected. Auto-seeding initial users, dishes, vendors and coupons...');
      await seedData();
      console.log('[QuickBite] Production database initialized successfully!');
    }
  } catch (err) {
    console.warn('[QuickBite] Auto-seed check warning:', err.message);
  }
};

// If run directly via node seeder.js
if (process.argv[1]?.endsWith('seeder.js')) {
  import('../config/db.js').then(async ({ default: connectDB }) => {
    await connectDB();
    await seedData();
    process.exit();
  });
}
