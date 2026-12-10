import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, Index, ManyToMany, JoinTable, OneToMany } from 'typeorm';
import { User } from './user.entity';
import { Message } from './message.entity';

@Entity('chat_sessions')
export class ChatSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToMany(() => User)
  @JoinTable({ name: 'chat_participants' })
  participants: User[];

  @ManyToMany(() => User)
  @JoinTable({ name: 'chat_admins' })
  admins: User[];

  @Column({ default: 'direct' })
  type: 'direct' | 'group';

  @Column({ nullable: true })
  groupName: string;

  @Column({ nullable: true })
  groupAvatar: string;

  @Column({ nullable: true })
  groupDescription: string;

  @Column({ nullable: true })
  groupInviteLink: string;

  @Column('simple-array')
  agentIds: string[];

  @Column('simple-array')
  agentNames: string[];

  @OneToMany(() => Message, (message) => message.chatSession, { cascade: true })
  messages: Message[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}