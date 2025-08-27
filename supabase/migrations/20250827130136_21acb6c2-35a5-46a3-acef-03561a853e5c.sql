-- Update the most recently created user to instructor role
UPDATE profiles 
SET role = 'instructor' 
WHERE user_id = (
  SELECT user_id 
  FROM profiles 
  ORDER BY created_at DESC 
  LIMIT 1
);