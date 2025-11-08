import express from 'express';
import multer from 'multer';
import AIController from '../controllers/ai.controller.js';

const router = express.Router();
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
        if (file.fieldname === 'audio') {
            if (file.mimetype.startsWith('audio/')) {
                cb(null, true);
            } else {
                cb(new Error('Solo se permiten archivos de audio'), false);
            }
        } else if (file.fieldname === 'image') {
            if (file.mimetype.startsWith('image/')) {
                cb(null, true);
            } else {
                cb(new Error('Solo se permiten archivos de imagen'), false);
            }
        } else {
            cb(new Error('Campo de archivo no válido'), false);
        }
    }
});

const handleMultipleFormats = (req, res, next) => {
    const contentType = req.get('Content-Type') || '';
    if (contentType.includes('multipart/form-data')) {
        upload.fields([
            { name: 'audio', maxCount: 1 },
            { name: 'image', maxCount: 1 }
        ])(req, res, (err) => {
            if (err) {
                return res.status(400).json({
                    success: false,
                    error: err.message
                });
            }
            if (req.files && req.files.audio) {
                req.body.type = 'voice';
            } else if (req.files && req.files.image) {
                req.body.type = 'image';
            }
            if (req.body.currentDiagram && typeof req.body.currentDiagram === 'string') {
                try {
                    req.body.currentDiagram = JSON.parse(req.body.currentDiagram);
                } catch (e) {
                    console.warn('⚠️ Could not parse currentDiagram from FormData');
                    req.body.currentDiagram = null;
                }
            }
            next();
        });
    } else {
        next();
    }
};

router.post('/generate-diagram', handleMultipleFormats, AIController.generateDiagram);
router.get('/features', AIController.getAIFeatures);

router.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'AI Service is running',
        timestamp: new Date().toISOString()
    });
});

export default router;