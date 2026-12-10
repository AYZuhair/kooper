import { createConnection, getRepository } from 'typeorm';
import { ChatSession } from '../entities/chat-session.entity';
import { Message } from '../entities/message.entity';
import { User } from '../entities/user.entity';

async function migrateMessages() {
  const connection = await createConnection();
  const chatRepo = getRepository(ChatSession);
  const messageRepo = getRepository(Message);
  const userRepo = getRepository(User);

  const chats = await chatRepo.find();
  for (const chat of chats) {
    if (Array.isArray((chat as any).messages) && (chat as any).messages.length > 0) {
      for (const m of (chat as any).messages) {
        const sender = await userRepo.findOne({ where: { id: m.senderId || m.sender } });
        const msg = messageRepo.create({
          id: m.id,
          chatSession: chat,
          sender,
          content: m.text,
          type: 'text',
          createdAt: new Date(m.createdAt),
        });
        await messageRepo.save(msg);
      }
      (chat as any).messages = [];
      await chatRepo.save(chat);
      console.log(`Migrated messages for chat ${chat.id}`);
    }
  }
  await connection.close();
  console.log('Migration complete.');
}

migrateMessages().catch(console.error); 