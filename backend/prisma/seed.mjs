import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function slugify(input) {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&h=600&q=80`;

const categories = [
  { name: 'Electronics', description: 'Phones, laptops and accessories', imageUrl: img('photo-1498049794561-7780e7231661') },
  { name: 'Fashion', description: 'Clothing, shoes and accessories', imageUrl: img('photo-1445205170230-053b83016050') },
  { name: 'Home & Kitchen', description: 'Appliances and household essentials', imageUrl: img('photo-1556911220-bff31c812dba') },
  { name: 'Groceries', description: 'Everyday food and supplies', imageUrl: img('photo-1542838132-92c53300491e') },
  { name: 'Handicrafts', description: 'Authentic Rwandan handmade products', imageUrl: img('photo-1528459801416-a9e53bbf4e17') },
];

const products = {
  'Samsung Galaxy A15': ['Electronics', 189999, 30, '6.5" display, 128GB storage, 5000mAh battery', img('photo-1511707171634-5f897ff02aa9')],
  'HP Pavilion 15 Laptop': ['Electronics', 749999, 12, 'Intel Core i5, 8GB RAM, 512GB SSD', img('photo-1496181133206-80ce9b88a853')],
  'Wireless Earbuds Pro': ['Electronics', 34999, 80, 'Bluetooth 5.3 with active noise cancellation', img('photo-1606220588913-b3aacb4d2f46')],
  'Anker Power Bank 20000mAh': ['Electronics', 29999, 50, 'Fast-charging dual USB power bank', img('photo-1609091839311-d5365f9ff1c5')],
  "Men's Casual Sneakers": ['Fashion', 24999, 40, 'Comfortable everyday sneakers, sizes 39-45', img('photo-1542291026-7eec264c27ff')],
  'Kitenge Print Dress': ['Fashion', 18999, 25, 'Vibrant African print dress, locally tailored', img('photo-1539008835657-9e8e9680c956')],
  'Leather Wallet': ['Fashion', 9999, 60, 'Genuine leather bifold wallet', img('photo-1627123424574-724758594e93')],
  'Electric Kettle 1.8L': ['Home & Kitchen', 15999, 35, 'Stainless steel fast-boil kettle', img('photo-1594213114663-d94db9b17125')],
  'Non-stick Cookware Set': ['Home & Kitchen', 45999, 20, '5-piece non-stick pots and pans set', img('photo-1556911073-38141963c9e0')],
  'Blender 2L': ['Home & Kitchen', 27999, 18, 'Powerful 600W kitchen blender', img('photo-1570222094114-d054a817e56b')],
  'Rwandan Coffee 1kg': ['Groceries', 8999, 100, 'Premium roasted Arabica from Huye', img('photo-1447933601403-0c6688de566e')],
  'Akabanga Chili Oil': ['Groceries', 2999, 200, 'Famous Rwandan hot chili oil', img('photo-1583454110551-21f2fa2afe61')],
  'Agaseke Woven Basket': ['Handicrafts', 12999, 30, 'Traditional peace basket, handwoven', img('photo-1610701596007-11502861dcfa')],
  'Imigongo Art Panel': ['Handicrafts', 34999, 10, 'Geometric cow-dung art from Eastern Province', img('photo-1578321272176-b7bbc0679853')],
  'Handmade Beaded Necklace': ['Handicrafts', 6999, 45, 'Colourful handcrafted beaded jewellery', img('photo-1515562141207-7a88fb7ce338')],
};

async function main() {
  console.log('🌱 Seeding database...');

  // Admin user
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@matic.rw';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@12345';
  const hashedAdminPassword = await bcrypt.hash(adminPassword, 10);
  
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: 'Admin',
      password: hashedAdminPassword,
      role: 'ADMIN',
    },
  });
  console.log(`✓ Admin user: ${adminEmail}`);

  // Customer user
  const customerEmail = 'customer@matic.rw';
  const customerPassword = 'Customer@123';
  const hashedCustomerPassword = await bcrypt.hash(customerPassword, 10);
  
  await prisma.user.upsert({
    where: { email: customerEmail },
    update: {},
    create: {
      email: customerEmail,
      name: 'John Customer',
      password: hashedCustomerPassword,
      phone: '+250788123456',
      role: 'CUSTOMER',
    },
  });
  console.log(`✓ Customer user: ${customerEmail}`);

  // Categories
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: slugify(cat.name) },
      update: {},
      create: {
        name: cat.name,
        slug: slugify(cat.name),
        description: cat.description,
        imageUrl: cat.imageUrl,
      },
    });
  }
  console.log(`✓ ${categories.length} categories created`);

  // Products
  let productCount = 0;
  for (const [name, [catName, price, stock, desc, imgUrl]] of Object.entries(products)) {
    const category = await prisma.category.findUnique({
      where: { slug: slugify(catName) },
    });
    if (category) {
      await prisma.product.upsert({
        where: { slug: slugify(name) },
        update: {},
        create: {
          name,
          slug: slugify(name),
          description: desc,
          price,
          stock,
          imageUrl: imgUrl,
          categoryId: category.id,
        },
      });
      productCount++;
    }
  }
  console.log(`✓ ${productCount} products created`);

  console.log('✅ Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
