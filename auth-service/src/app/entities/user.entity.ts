import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { AgentHistory } from './agent-history.entity';
import { FriendRequest } from './friend-request.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column()
  name: string;

  @Column({ unique: true, nullable: true }) // temporarily allow null
  username: string;

  @Column({ nullable: true })
  theme?: string;

  @Column({ nullable: true })
  language?: string;

  @Column({ nullable: true })
  timezone?: string;

  @Column({ nullable: true })
  datetimeFormat?: string;

  @Column({ nullable: true })
  fontSize?: string;

  @Column({ nullable: true })
  uiScaling?: string;

  @Column({ default: false })
  colorBlindMode?: boolean;

  @Column({ default: 'auto' })
  uiIntensity: 'auto' | 'performance' | 'polish';

  @Column({ type: 'json' , nullable: true })
  notifications?: {
    email?: boolean;
    push?: boolean;
    newsletter?: boolean;
  };

  @Column({ default: false })
  twoFactorEnabled?: boolean;

  @Column({ default: false })
  isOnline: boolean;

  @Column({ nullable: true })
  phone?: string;

  @Column({ nullable: true })
  profilePicUrl?: string;

  @Column({ nullable: true })
  lastLoginAt?: Date;

  @Column({ default: false })
  emailVerified: boolean;

  @Column({ nullable: true })
  emailVerificationToken?: string;

  @Column({ default: 'user' })
  role: 'user' | 'staff' | 'admin';

  @Column({ default: 'active' })
  status: 'active' | 'banned' | 'suspended';

  @ManyToMany(() => User, (user) => user.friends)
  @JoinTable({ name: 'user_friends' })
  friends: User[];

  @OneToMany(() => FriendRequest, (fr) => fr.fromUser)
  sentFriendRequests: FriendRequest[];

  @OneToMany(() => FriendRequest, (fr) => fr.toUser)
  receivedFriendRequests: FriendRequest[];

  @Column({ type: 'json', nullable: true })
  chatPreferences?: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => AgentHistory, (history) => history.user)
  agentHistory: AgentHistory[];

  // Admin-controlled weekly token limit (null = use global default of 100_000)
  @Column({ type: 'int', nullable: true })
  tokenLimitOverride?: number;

  // Admin additive delta — adds/subtracts tokens from the effective limit
  // without overwriting the base limit or touching historical records.
  @Column({ type: 'int', default: 0 })
  tokenLimitAdjustment?: number;
}
