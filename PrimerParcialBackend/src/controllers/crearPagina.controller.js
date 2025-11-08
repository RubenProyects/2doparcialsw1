import path from 'path';
import fs from 'fs';
import archiver from 'archiver';
import { response } from '../middlewares/catchedAsync.js';
import { getSalaById } from '../models/sala.model.js';
import { rm } from 'fs/promises';
import SpringBootProjectBuilder from '../generators/SpringBootProjectBuilder.js';
import FlutterProjectBuilder from '../generators/FlutterProjectBuilder.js';

const rutaBase = 'C:/Users/Public/Documents/proyectos';

class CrearPaginaController {
  exportarSpringBootDesdeSala = async (req, res) => {
    const { id } = req.params;
    try {
      const [sala] = await getSalaById(id);
      if (!sala) {
        console.error(`❌ Sala ${id} no encontrada`);
        return response(res, 404, { error: 'Sala no encontrada' });
      }
      if (!sala.xml) {
        console.error(`❌ Sala ${id} no tiene diagrama XML`);
        return response(res, 400, { 
          error: 'La sala no contiene un diagrama UML',
          mensaje: 'Por favor, crea un diagrama en la pizarra antes de exportar'
        });
      }
      const titulo = sala.title || 'proyecto';
      const xmlString = sala.xml;
      const builder = new SpringBootProjectBuilder(titulo, xmlString, rutaBase);
      await builder.build();
      await this.comprimirProyecto(titulo);
      await this.enviarZip(res, titulo);
    } catch (error) {
      console.error('❌ Error exportando Spring Boot:', error);
      console.error('Stack trace:', error.stack);
      return response(res, 500, { 
        error: 'Error al generar proyecto Spring Boot',
        detalles: error.message,
        tipo: error.name
      });
    }
  };

  exportarSpringBootDesdeSalaConRelaciones = async (req, res) => {
    return this.exportarSpringBootDesdeSala(req, res);
  };

  exportar = async (req, res) => {
    return this.exportarSpringBootDesdeSala(req, res);
  };

  exportarFlutterDesdeSala = async (req, res) => {
    const { id } = req.params;
    try {
      const [sala] = await getSalaById(id);
      if (!sala) {
        console.error(`❌ Sala ${id} no encontrada`);
        return response(res, 404, { error: 'Sala no encontrada' });
      }
      if (!sala.xml) {
        console.error(`❌ Sala ${id} no tiene diagrama XML`);
        return response(res, 400, { 
          error: 'La sala no contiene un diagrama UML',
          mensaje: 'Por favor, crea un diagrama en la pizarra antes de exportar'
        });
      }      
      const titulo = sala.title || 'proyecto';
      const xmlString = sala.xml;
      const builder = new FlutterProjectBuilder(titulo, xmlString, rutaBase);
      await builder.build();
      await this.comprimirProyecto(`${titulo}_flutter`);
      await this.enviarZip(res, `${titulo}_flutter`);
    } catch (error) {
      console.error('❌ Error exportando Flutter:', error);
      console.error('Stack trace:', error.stack);
      return response(res, 500, { 
        error: 'Error al generar proyecto Flutter',
        detalles: error.message,
        tipo: error.name
      });
    }
  };

  comprimirProyecto = async (titulo) => {
    const rutaFinal = path.join(rutaBase, titulo);
    const zipPath = path.join(rutaBase, `${titulo}.zip`);
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });
      output.on('close', () => {
        resolve();
      });
      archive.on('error', (err) => {
        console.error('❌ Error comprimiendo:', err);
        reject(err);
      });
      archive.pipe(output);
      archive.directory(rutaFinal, false);
      archive.finalize();
    });
  };

  enviarZip = async (res, titulo) => {
    const rutaFinal = path.join(rutaBase, titulo);
    const zipPath = path.join(rutaBase, `${titulo}.zip`);
    try {
      const zipBuffer = fs.readFileSync(zipPath);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename=${titulo}.zip`);
      res.send(zipBuffer);
      await rm(rutaFinal, { recursive: true, force: true });
      await rm(zipPath, { force: true });
    } catch (error) {
      console.error('❌ Error al enviar ZIP:', error.message);
      throw error;
    }
  };
}

export default CrearPaginaController;
