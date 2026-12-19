interface ISiteMetadataResult {
  siteTitle: string;
  siteUrl: string;
  repositoryUrl: string;
  description: string;
  logo: string;
  navLinks: {
    name: string;
    url: string;
  }[];
}

const getBasePath = () => {
  const baseUrl = import.meta.env.BASE_URL;
  return baseUrl === '/' ? '' : baseUrl;
};

const data: ISiteMetadataResult = {
  siteTitle: '路古在路上',
  siteUrl: 'https://quitino.github.io',
  repositoryUrl: 'https://github.com/Quitino/running_page',
  logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQTtc69JxHNcmN1ETpMUX4dozAgAN6iPjWalQ&usqp=CAU',
  description: 'Personal site and blog',
  navLinks: [
    {
      name: 'Summary',
      url: `${getBasePath()}/summary`,
    },
    {
      name: '主页',
      url: 'https://quitino.github.io',
    },
    {
      name: '关于',
      url: 'https://quitino.github.io/about',
    },
  ],
};

export default data;
