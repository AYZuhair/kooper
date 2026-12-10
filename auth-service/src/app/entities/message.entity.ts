import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, Index } from 'typeorm';
import { ChatSession } from './chat-session.entity';
import { User } from './user.entity';

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @ManyToOne(() => ChatSession, (chat) => chat.messages, { onDelete: 'CASCADE' })
  chatSession: ChatSession;

  @ManyToOne(() => User, { nullable: true })
  sender: User;

  @Column({ type: 'text', nullable: true })
  content: string;

  @Column({ type: 'enum', enum: ['text', 'image', 'video', 'file', 'system'], default: 'text' })
  type: 'text' | 'image' | 'video' | 'file' | 'system';

  @Column({ type: 'text', nullable: true })
  mediaUrl: string;

  @Column({ nullable: true })
  replyToMessageId: string;

  @Column('simple-array', { nullable: true })
  mentions: string[];

  @Column('jsonb', { nullable: true })
  reactions: { [emoji: string]: string[] };

  @Column('jsonb', { nullable: true })
  readBy: string[];

  @Column({ default: false })
  isPinned: boolean;

  @Column({ default: false })
  isEdited: boolean;

  @Column('jsonb', { nullable: true })
  editHistory: { content: string; editedAt: Date }[];

  @Column({ default: false })
  isDeleted: boolean;

  @Column({ nullable: true })
  deletedAt: Date;

  @Column('jsonb', { nullable: true })
  systemEvent: {
    type: string;
    data: any;
  };

  @Index()
  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
} 