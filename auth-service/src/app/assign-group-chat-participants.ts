import { DataSource } from 'typeorm';
import { ChatSession } from './entities/chat-session.entity';
import { User } from './entities/user.entity';

async function migrateChatSessions() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    username: process.env.DB_USERNAME || 'kooper_user',
    password: process.env.DB_PASSWORD || 'kooper_password',
    database: process.env.DB_DATABASE || 'kooper_db',
    entities: [User, ChatSession],
    synchronize: false,
  });
  await dataSource.initialize();
  const chatRepo = dataSource.getRepository(ChatSession);
  const userRepo = dataSource.getRepository(User);
  const chats = await chatRepo.find({ relations: ['participants', 'user'] });
  let updated = 0;
  for (const chat of chats) {
    // If already migrated, skip
    if (chat.participants && chat.participants.length > 0) continue;
    // If old user field exists, migrate
    if ((chat as any).user) {
      const user = await userRepo.findOne({ where: { id: (chat as any).user.id } });
      if (user) {
        chat.participants = [user];
        chat.type = 'direct';
        await chatRepo.save(chat);
        updated++;
        console.log(`Migrated chat ${chat.id} to participants array.`);
      }
    }
  }
  console.log(`Migrated ${updated} chat sessions.`);
  await dataSource.destroy();
}

migrateChatSessions().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
}); 