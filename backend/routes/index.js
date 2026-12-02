const express = require('express');
const listingRoutes = require('./listingRoutes');
const authRoutes = require('./authRoutes');
const plannerRoutes = require('./plannerRoutes');
const communityRoutes = require('./communityRoutes');

const apiV1 = express.Router();

apiV1.use(plannerRoutes);
apiV1.use(listingRoutes);
apiV1.use(authRoutes);
apiV1.use(communityRoutes);

module.exports = apiV1;
