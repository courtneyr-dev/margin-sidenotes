<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
get_header();
?>
<main id="primary" class="csf-main site-main">
	<?php
	while ( have_posts() ) :
		the_post();
		?>
		<article id="post-<?php the_ID(); ?>" <?php post_class(); ?>>
			<header class="entry-header">
				<h1><?php the_title(); ?></h1>
			</header>
			<div class="entry-content">
				<?php the_content(); ?>
			</div>
		</article>
		<?php
		if ( comments_open() || get_comments_number() ) :
			?>
			<section id="comments" class="comments-area">
				<h2>Comments</h2>
				<?php comments_template(); ?>
			</section>
			<?php
		endif;
	endwhile;
	?>
</main>
<?php
get_sidebar();
get_footer();
