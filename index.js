import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import cors from 'cors';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
        credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
});

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files
app.use(express.static('public'));

// Basic route
app.get('/', (req, res) => {
    res.send('Servidor Socket.IO funcionando');
});

//Usuarios conectados
const connectedUsers = new Map();

// Middleware para autenticar usuarios
io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
        return next(new Error('Autenticación requerida'));
    }
    // Aquí podrías agregar lógica para verificar el token
    socket.userId = token; // Asignar el token como userId para este ejemplo
    connectedUsers.set(socket.userId, socket.id);
    next();
});


// Socket.IO connection
io.on('connection', (socket) => {
    console.log(`Nuevo usuario conectado: ${socket.id}`);

    //Mensaje de bienvenida
    //socket.emit('mensaje-bienvenida', { userId:socket.userId });
    io.emit('usuario:nuevo', { userId:socket.userId });

    // Mensaje a todos los usuarios
    socket.on('enviar-mje:general', (data) => {
        console.log(`Mensaje recibido de ${socket.userId} : ${data.mensaje}`);
        const mensajeData = {
            id: Date.now(),
            userId: socket.userId,
            message: data.mensaje.trim(),
            timestamp: new Date().toISOString()
        };
        io.emit('mensaje-general', mensajeData);
    })

    // Usuarios en línea
    io.emit('usuarios:online', {
        count: connectedUsers.size,
        users: Array.from(connectedUsers.keys())
    });

    // Evento: Usuario está escribiendo
    socket.on('escribiendo:inicio', () => {
        io.emit('usuario:escribiendo', { userId: socket.userId });
    });

    // Evento: Usuario dejó de escribir
    socket.on('escribiendo:terminar', () => {
        io.emit('usuario:no-escribiendo', { userId: socket.userId });
    });


    //Desconexión
    socket.on('disconnect', () => {
        console.log(`Usuario desconectado: ${socket.id}`);
        connectedUsers.delete(socket.userId);
        io.emit('usuarios:online', {
            count: connectedUsers.size,
            users: Array.from(connectedUsers.keys())
        });
        io.emit('usuario-desconectado', { count: connectedUsers.size, userId: socket.userId });
    });

});

const PORT = process.env.PORT || 8080;

httpServer.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});