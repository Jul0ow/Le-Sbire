import { createMemoryRepo } from '../memoryRepo';
import { repoContract } from './repoContract';

repoContract('memory', () => createMemoryRepo());
