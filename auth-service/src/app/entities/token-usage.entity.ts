import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { User } from './user.entity';

@Entity('token_usage')
@Index(['userId', 'weekStart']) // Fast weekly aggregation queries
export class TokenUsage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  // 'assistant' for Co-pilot, otherwise the agent's UUID
  @Column()
  agentId: string;

  @Column()
  agentName: string;

  @Column({ nullable: true })
  agentCategory: string;

  @Column({ default: 0 })
  promptTokens: number;

  @Column({ default: 0 })
  completionTokens: number;

  @Column({ default: 0 })
  totalTokens: number;

  // The Monday (UTC) that starts the week this record belongs to.
  // This is how we do weekly grouping without ever deleting data.
  @Column({ type: 'timestamptz' })
  weekStart: Date;

  @CreateDateColumn()
  createdAt: Date;
}
