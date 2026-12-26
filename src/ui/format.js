// Labels and number formats shared by the page and by the build (tools/seo-plugin.js)
export const STATUS = { ongoing: 'Ongoing', completed: 'Completed', upcoming: 'Upcoming', design: '3D design' };
export const TYPE = {
  warehouse: 'Warehouse',
  township: 'Township',
  hotel: 'Hotel',
  factory: 'Factory',
  yard: 'Yard development',
  corporate: 'Corporate house',
};

export const formatCr = (v) => `₹${Number(v).toFixed(2).replace(/\.00$/, '')} Cr`;
export const formatArea = (v) => `${Math.round(v).toLocaleString('en-IN')} sq ft`;
