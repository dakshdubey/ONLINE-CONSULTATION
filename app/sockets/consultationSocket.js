module.exports = (io) => {
    io.on('connection', (socket) => {
        console.log('A user connected:', socket.id);

        socket.on('join_room', (roomId) => {
            socket.join(roomId);
            console.log(`User joined room: ${roomId}`);
        });

        socket.on('send_message', (data) => {
            const { roomId, message, senderId, senderName } = data;
            io.to(roomId).emit('receive_message', {
                message,
                senderId,
                senderName,
                timestamp: new Date()
            });
        });

        socket.on('disconnect', () => {
            console.log('User disconnected:', socket.id);
        });
    }
    )
};
