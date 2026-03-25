const express = require('express');
const router = express.Router();
// Controller file path sariya irukanum
const { registerUser, loginUser } = require('../controllers/userController'); 


// Register route
router.post('/register', registerUser);
router.post('/login', loginUser);

module.exports = router; // Itha miss panna thaan crash aagum
