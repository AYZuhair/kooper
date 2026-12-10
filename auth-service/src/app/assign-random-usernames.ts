import { DataSource } from 'typeorm';
import { User } from './entities/user.entity';

// Utility to generate a random username
function generateUsername(name: string, id: string) {
  const base = name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 10);
  const suffix = id.slice(0, 6);
  return `${base || 'user'}${suffix}`;
}

async function assignUsernames() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    username: process.env.DB_USERNAME || 'kooper_user',
    password: process.env.DB_PASSWORD || 'kooper_password',
    database: process.env.DB_DATABASE || 'kooper_db',
    entities: [User],
    synchronize: false,
  });
  await dataSource.initialize();
  const userRepo = dataSource.getRepository(User);
  const users = await userRepo.find();
  let updated = 0;
  for (const user of users) {
    if (!user.username) {
      let username;
      let tries = 0;
      do {
        username = generateUsername(user.name, user.id) + (tries ? Math.floor(Math.random() * 1000) : '');
        tries++;
      } while (await userRepo.findOne({ where: { username } }));
      user.username = username;
      await userRepo.save(user);
      updated++;
      console.log(`Assigned username '${username}' to user ${user.email}`);
    }
  }
  console.log(`Assigned usernames to ${updated} users.`);
  await dataSource.destroy();
}

assignUsernames().catch((err) => {
  console.error('Error assigning usernames:', err);
  process.exit(1);
}); 