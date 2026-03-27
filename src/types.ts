export type View = 'login' | 'register' | 'feed' | 'profile' | 'chat' | 'shorts' | 'events' | 'threads' | 'search' | 'shop' | 'create' | 'group_profile' | 'groups_list' | 'live';

export interface UserData {
  id: number;
  userID: number;
  username: string;
  email: string;
  phone?: string;
  password?: string;
  profilePic?: string;
  coverPic?: string;
  bio?: string;
  is_owner?: boolean;
  is_verified?: boolean;
  is_food_local?: boolean;
  is_matustar?: boolean;
  unread_count?: number;
  followers_count?: number;
  following_count?: number;
  posts_count?: number;
  is_following?: boolean;
  is_admin?: boolean;
}

export interface Post {
  id: number;
  type: 'state' | 'x' | 'short' | 'post';
  media_type?: 'video' | 'image' | 'carousel';
  user_id: number;
  username: string;
  profilePic?: string;
  content: string;
  media_url?: string;
  media_files?: string;
  hashtags?: string;
  likes: number;
  views?: number;
  is_live?: boolean;
  is_owner?: boolean;
  is_verified?: boolean;
  is_food_local?: boolean;
  is_matustar?: boolean;
  created_at: string;
  source_type?: string;
  group_id?: number;
  group_name?: string;
  group_image?: string;
  is_liked?: boolean;
}

export interface Group {
  id: number;
  name: string;
  description?: string;
  image_url?: string;
  owner_id: number;
  created_at: string;
  member_count?: number;
  is_member?: boolean;
  created_by?: number;
}

export interface Message {
  id: number;
  chat_id: number;
  sender_id: number;
  content: string;
  media_url?: string;
  media_type?: 'image' | 'video' | 'audio';
  created_at: string;
  username?: string;
  profilePic?: string;
  shared_post_id?: number;
}

export interface Chat {
  id: number;
  type: 'direct' | 'group';
  name?: string;
  image_url?: string;
  last_message?: string;
  last_message_time?: string;
  unread_count?: number;
  other_user_id?: number;
  other_username?: string;
  other_profile_pic?: string;
  streak_count?: number;
  last_streak_date?: string;
  is_group?: boolean;
}

export interface Event {
  id: number;
  title: string;
  description: string;
  date: string;
  location: string;
  image_url?: string;
  creator_id: number;
  creator_username?: string;
  attendee_count?: number;
  is_attending?: boolean;
}

export interface Comment {
  id: number;
  post_id: number;
  user_id: number;
  username: string;
  profilePic?: string;
  content: string;
  likes: number;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  image_url?: string;
  seller_id: number;
  seller_username?: string;
  created_at: string;
}

export interface Live {
  id: number;
  user_id: number;
  username: string;
  profilePic?: string;
  status: 'active' | 'ended';
  group_id?: number;
  created_at: string;
}

export interface Participant {
  id: number;
  username: string;
  profilePic?: string;
}
