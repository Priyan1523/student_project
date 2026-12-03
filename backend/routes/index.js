const express = require('express');
const listingRoutes = require('./listingRoutes');
const authRoutes = require('./authRoutes');
const plannerRoutes = require('./plannerRoutes');
const communityRoutes = require('./communityRoutes');
const noticeboardRoutes = require('./noticeboardRoutes');
const safetyRoutes = require('./safetyRoutes');
const hiddenGemRoutes = require('./hiddenGemRoutes');
const crowdRoutes = require('./crowdRoutes');
const userProfileRoutes = require('./userProfileRoutes');

const apiV1 = express.Router();

apiV1.use(plannerRoutes);
apiV1.use(listingRoutes);
apiV1.use(authRoutes);
apiV1.use(communityRoutes);
apiV1.use(noticeboardRoutes);
apiV1.use(safetyRoutes);
apiV1.use(hiddenGemRoutes);
apiV1.use(crowdRoutes);
apiV1.use(userProfileRoutes);

module.exports = apiV1;
