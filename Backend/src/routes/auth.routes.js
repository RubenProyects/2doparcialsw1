import { Router } from "express";
import userController from '../controllers/auth.controllers.js';

import { authRequired, checkNotAuthenticated } from '../middlewares/validateToken.js';
import userSchema from '../schemas/userSchema.js';
import validateSchema from '../middlewares/validateSchema.js';

const router = Router();

router.post('/register', checkNotAuthenticated, validateSchema(userSchema), userController.register);

// Permitimos login aunque exista una sesión previa: refresca el token
router.post('/login', userController.login);

router.post('/logout', authRequired, userController.logout);

router.get("/notEmail", authRequired, userController.getSalaByNotEmail);

router.get("/", authRequired, userController.profile);

router.delete("/", authRequired, userController.delete);

export default router;
