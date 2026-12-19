import dynamic from 'next/dynamic';
import Head from 'next/head';

const Editor = dynamic(() => import('../components/Editor'), { ssr: false });

export default function Home() {
  return (
    <>
      <Head>
        <title>CodeSpace - Online Compiler</title>
        <meta name="description" content="A modern online code compiler and editor." />
      </Head>
      <Editor />
    </>
  );
}
