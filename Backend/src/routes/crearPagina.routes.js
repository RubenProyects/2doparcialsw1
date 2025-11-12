import { Router } from 'express';
import CrearPaginaController from '../controllers/crearPagina.controller.js';

const router = Router();

// ✅ CORRECCIÓN: Instanciar el controlador antes de usar sus métodos
const crearPaginaController = new CrearPaginaController();

router.post('/exportarSpringBoot/:id', crearPaginaController.exportarSpringBootDesdeSala);

router.post('/exportarSpringBoot', crearPaginaController.exportarSpringBootDesdeSalaConRelaciones);

router.post('/exportarFlutter/:id', crearPaginaController.exportarFlutterDesdeSala);

router.post('/:id', crearPaginaController.exportar);

export default router;
