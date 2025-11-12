import { createSala, getSalaById, getSala, updateSala, deleteSala } from '../models/sala.model.js';
import { catchedAsync, response } from '../middlewares/catchedAsync.js';

class SalaController {
    constructor() {}

    register = catchedAsync(async (req, res) => {
        const { title, xml, description } = req.body;
        const userId = req.user.id;
        const sala = await createSala(title, xml, description, userId);
        response(res, 201, sala);
    });

    update = catchedAsync(async (req, res) => {
        const { title, xml, description } = req.body;
        const { id } = req.params;
        if (!title && !xml && !description) {
            return response(res, 400, { 
                error: true, 
                message: 'Debe proporcionar al menos un campo: title, xml o description.' 
            });
        }
        try {
            const io = req.app.get('io');
            const sala = await updateSala(id, title, xml, description, io);
            response(res, 200, {
                success: true,
                message: 'Sala actualizada correctamente',
                data: sala
            });
        } catch (error) {
            console.error(`❌ Controller: Error actualizando sala ${id}:`, error.message);
            response(res, 500, { 
                error: true, 
                message: 'Error interno del servidor al actualizar la sala' 
            });
        }
    });

    getSalaById = catchedAsync(async (req, res) => {
        const { id } = req.params;        
        const sala = await getSalaById(id);
        response(res, 200, sala);
    });

    getSalas = catchedAsync(async (req, res) => {
        const userId = req.user?.id || 1;
        const salas = await getSala(userId);
        response(res, 200, salas);
    });

    delete = catchedAsync(async (req, res) => {
        const { id } = req.params;
        const sala = await deleteSala(id);
        response(res, 200, sala);
    });
}

export default new SalaController();
