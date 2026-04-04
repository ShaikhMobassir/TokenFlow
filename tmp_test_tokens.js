const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://kghwhbnewxpwznmoixgp.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtnaHdoYm5ld3hwd3pubW9peGdwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0NDYwOTEsImV4cCI6MjA5MDAyMjA5MX0.k2c1DM-bGn_eO1XiAIAvdHRpA-UijS3zFrQV_6Oed5M'
);

async function run() {
  console.log('Fetching tokens...');
  const { data, error } = await supabase.from('tokens').select('*').order('joined_at', { ascending: false }).limit(20);
  if (error) {
    console.error(error);
  } else {
    console.log(JSON.stringify(data, null, 2));
  }

  console.log('Fetching departments...');
  const { data: depts, error: err2 } = await supabase.from('departments').select('*');
  if (err2) {
    console.error(err2);
  } else {
    console.log(JSON.stringify(depts, null, 2));
  }
}

run();
